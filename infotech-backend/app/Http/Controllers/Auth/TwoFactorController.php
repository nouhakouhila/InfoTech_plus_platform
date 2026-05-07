<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;

class TwoFactorController extends Controller
{
    // ── POST /api/auth/two-factor/verify ──────────────────────────
    public function verify(Request $request): JsonResponse
    {
        $request->validate([
            'two_factor_token' => ['required', 'string'],
            'code'             => ['required', 'string'],
        ]);

        try {
            $payload = decrypt($request->two_factor_token);
        } catch (\Throwable) {
            return response()->json([
                'message' => 'Invalid session. Please sign in again.',
            ], 422);
        }

        if (now()->timestamp > $payload['expires_at']) {
            return response()->json([
                'message' => 'Session expired. Please sign in again.',
            ], 422);
        }

        $user   = User::find($payload['user_id']);
        $method = $payload['method'] ?? 'email';

        if (!$user) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        // ── Route to correct verification method ───────────────────
        if ($method === 'totp') {
            return $this->verifyTotp($request, $user);
        }

        // Default: email OTP verification (existing logic)
        return $this->verifyEmail($request, $user);
    }
// ── Email OTP verification (extracted from old verify()) ──────
    private function verifyEmail(Request $request, User $user): JsonResponse
    {
        if (!$user->two_factor_expires_at ||
            now()->isAfter($user->two_factor_expires_at)) {
            return response()->json([
                'message' => 'Code expired. Please sign in again.',
            ], 422);
        }

        if ($user->two_factor_attempts >= 5) {
            DB::table('users')->where('id', $user->id)->update([
                'two_factor_code'       => null,
                'two_factor_expires_at' => null,
                'two_factor_attempts'   => 0,
            ]);
            ActivityLogger::twoFactorFailed($user->id);
            return response()->json([
                'message' => 'Too many attempts. Please sign in again.',
            ], 429);
        }

        if (!Hash::check($request->code, $user->two_factor_code)) {
            DB::table('users')->where('id', $user->id)
                ->increment('two_factor_attempts');
            ActivityLogger::twoFactorFailed($user->id);
            $remaining = 5 - ($user->two_factor_attempts + 1);
            return response()->json([
                'message' => "Incorrect code. {$remaining} attempt(s) remaining.",
            ], 422);
        }

        DB::table('users')->where('id', $user->id)->update([
            'two_factor_code'       => null,
            'two_factor_expires_at' => null,
            'two_factor_attempts'   => 0,
        ]);

        return $this->completeLogin($user);
    }

    private function verifyTotp(Request $request, User $user): JsonResponse
    {
        $code = $request->code;

        // ── Try backup code first ──────────────────────────────────
        // Backup codes are 10-character strings (different from 6-digit TOTP)
        // If the user types a 10-char code, treat it as backup
        if (strlen($code) === 10) {
            return $this->verifyBackupCode($code, $user);
        }

        // ── Verify TOTP code ───────────────────────────────────────
        $google2fa = new Google2FA();

        // Decrypt the stored secret — we encrypted it for safety
        try {
            $secret = decrypt($user->totp_secret);
        } catch (\Throwable) {
            return response()->json([
                'message' => 'TOTP configuration error. Please contact support.',
            ], 500);
        }

        // verifyKey checks the current code AND the previous/next window
        // Why? Clocks are not perfectly synced — allow ±30 second tolerance
        // window: 1 = allow 1 period before and after (90 second window total)
        $valid = $google2fa->verifyKey($secret, $code, 1);

        if (!$valid) {
            ActivityLogger::twoFactorFailed($user->id);
            return response()->json([
                'message' => 'Incorrect code. Make sure your device clock is accurate.',
            ], 422);
        }

        return $this->completeLogin($user);
    }

    // ── Backup code verification ───────────────────────────────────
    private function verifyBackupCode(string $code, User $user): JsonResponse
    {
        // Read the stored hashed backup codes
        $storedCodes = $user->totp_backup_codes
            ? json_decode(decrypt($user->totp_backup_codes), true)
            : [];

        if (empty($storedCodes)) {
            return response()->json([
                'message' => 'No backup codes available.',
            ], 422);
        }

        // Find which stored hash matches the submitted code
        // We use hash_equals inside Hash::check for timing safety
        $matchIndex = null;
        foreach ($storedCodes as $index => $hashedCode) {
            if (Hash::check($code, $hashedCode)) {
                $matchIndex = $index;
                break;
            }
        }

        if ($matchIndex === null) {
            ActivityLogger::twoFactorFailed($user->id);
            return response()->json([
                'message' => 'Invalid backup code.',
            ], 422);
        }

        // Remove the used backup code — each code is single-use
        // This prevents an attacker who finds one code from reusing it
        unset($storedCodes[$matchIndex]);
        $remaining = array_values($storedCodes); // re-index array

        DB::table('users')->where('id', $user->id)->update([
            'totp_backup_codes' => encrypt(json_encode($remaining)),
        ]);

        ActivityLogger::record(
            event:      'backup_code_used',
            userId:     $user->id,
            properties: ['remaining_codes' => count($remaining)],
            ip:         config('request.ip'),
            userAgent:  config('request.user_agent')
        );

        return $this->completeLogin($user);
    }

    // ── Shared login completion ────────────────────────────────────
    // Both email OTP and TOTP flow through this after verification
    private function completeLogin(User $user): JsonResponse
    {
        Auth::login($user);
        request()->session()->regenerate();

        ActivityLogger::twoFactorVerified($user->id);
        ActivityLogger::loginSuccess($user->id, $user->email);

        return response()->json([
            'message' => 'Verification successful.',
            'user'    => $user,
        ]);
    }

    // ── GET /api/auth/two-factor/totp/setup ───────────────────────
    // Generate a new TOTP secret + QR code for the admin to scan
    public function totpSetup(): JsonResponse
    {
        $user      = auth()->user();
        $google2fa = new Google2FA();

        // Generate a cryptographically random secret key
        // 32 characters of Base32 encoded random bytes
        // This becomes the shared secret between the app and server
        $secret = $google2fa->generateSecretKey(32);

        // Store the secret ENCRYPTED in the DB
        // totp_confirmed = false until admin verifies the setup worked
        DB::table('users')->where('id', $user->id)->update([
            'totp_secret'    => encrypt($secret),
            'totp_confirmed' => false,
        ]);

        // Build the QR code URL — this is a standard format all
        // authenticator apps understand (otpauth://)
        // Format: otpauth://totp/LABEL?secret=SECRET&issuer=ISSUER
        $qrUrl = $google2fa->getQRCodeUrl(
            company: 'Infotech+',          // shown in the app as issuer name
            holder:  $user->email,         // shown in the app as account name
            secret:  $secret
        );

        // Render the QR code as SVG
        // SVG is better than PNG — scalable, no blur, smaller file size
        $renderer = new ImageRenderer(
            new RendererStyle(200),        // 200px size
            new SvgImageBackEnd()
        );
        $writer = new Writer($renderer);
        $qrSvg  = $writer->writeString($qrUrl);

        // Return both the QR code and the plain secret
        // The plain secret is for admins who want to enter it manually
        // instead of scanning (e.g. on desktop without a camera)
        return response()->json([
            'qr_code' => base64_encode($qrSvg),   // base64 encoded SVG
            'secret'  => $secret,                  // for manual entry
            'message' => 'Scan the QR code with your authenticator app, then enter the 6-digit code to confirm setup.',
        ]);
    }

    // ── POST /api/auth/two-factor/totp/confirm ────────────────────
    // Admin scanned the QR and enters their first code to confirm
    // the setup actually worked before we lock it in
    public function totpConfirm(Request $request): JsonResponse
    {
        $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user      = auth()->user();
        $google2fa = new Google2FA();

        if (!$user->totp_secret) {
            return response()->json([
                'message' => 'No TOTP setup in progress. Please start setup first.',
            ], 422);
        }

        try {
            $secret = decrypt($user->totp_secret);
        } catch (\Throwable) {
            return response()->json([
                'message' => 'Setup error. Please restart TOTP setup.',
            ], 500);
        }

        // Verify the code the admin just entered
        if (!$google2fa->verifyKey($secret, $request->code, 1)) {
            return response()->json([
                'message' => 'Code incorrect. Make sure you scanned the QR code correctly and try again.',
            ], 422);
        }

        // Generate 8 backup codes
        // Each is a random 10-character string
        $backupCodes = [];
        $hashedCodes = [];

        for ($i = 0; $i < 8; $i++) {
            // Generate 5 random bytes → 10 hex chars → easy to type
            $plain = bin2hex(random_bytes(5));
            $backupCodes[] = $plain;           // return to user — shown ONCE
            $hashedCodes[] = Hash::make($plain); // store hash in DB
        }

        // Enable TOTP 2FA — method = 'totp', confirmed = true
        DB::table('users')->where('id', $user->id)->update([
            'two_factor_enabled' => true,
            'two_factor_method'  => 'totp',
            'totp_confirmed'     => true,
            // Encrypt the backup codes array before storing
            'totp_backup_codes'  => encrypt(json_encode($hashedCodes)),
        ]);

        ActivityLogger::twoFactorEnabled($user->id);

        // Return the PLAIN backup codes ONE TIME ONLY
        // After this they are never shown again — only hashes stored
        // Admin must save these somewhere safe
        return response()->json([
            'message'      => 'TOTP 2FA enabled successfully.',
            'backup_codes' => $backupCodes,
            // Format for display: "xxxxx-xxxxx" (split at 5 chars)
            'backup_codes_formatted' => array_map(
                fn($c) => substr($c, 0, 5) . '-' . substr($c, 5),
                $backupCodes
            ),
        ]);
    }



    // ── POST /api/auth/two-factor/resend ──────────────────────────
    // Admin can request a new code if theirs expired or was not received
    public function resend(Request $request): JsonResponse
    {
        $request->validate([
            'two_factor_token' => ['required', 'string'],
        ]);

        try {
            $payload = decrypt($request->two_factor_token);
        } catch (\Throwable) {
            return response()->json([
                'message' => 'Invalid session. Please sign in again.',
            ], 422);
        }

        if (now()->timestamp > $payload['expires_at']) {
            return response()->json([
                'message' => 'Session expired. Please sign in again.',
            ], 422);
        }

        $user = User::find($payload['user_id']);
        if (!$user) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        // Generate a new fresh code
        $plainCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('users')->where('id', $user->id)->update([
            'two_factor_code'       => Hash::make($plainCode),
            'two_factor_expires_at' => now()->addMinutes(10),
            'two_factor_attempts'   => 0,
        ]);

        try {
            \Mail::to($user->email)->send(new \App\Mail\TwoFactorCodeMail($plainCode));
        } catch (\Throwable $e) {
            \Log::error('2FA resend failed: ' . $e->getMessage());
        }

        ActivityLogger::twoFactorCodeSent($user->id);

        return response()->json([
            'message' => 'A new code has been sent to your email.',
        ]);
    }

        // ── POST /api/auth/two-factor/enable ──────────────────────────
    // ── POST /api/auth/two-factor/enable (update existing) ────────
    // Now supports choosing method: email or totp
    public function enable(Request $request): JsonResponse
    {
        $request->validate([
            'method' => ['required', 'in:email,totp'],
        ]);

        $user = auth()->user();

        if ($request->method === 'totp') {
            // For TOTP, redirect to setup flow — cannot enable directly
            return response()->json([
                'message'       => 'Please complete TOTP setup first.',
                'requires_setup'=> true,
            ], 202);
        }

        // Email OTP — enable directly, no setup needed
        DB::table('users')->where('id', $user->id)->update([
            'two_factor_enabled' => true,
            'two_factor_method'  => 'email',
        ]);

        ActivityLogger::twoFactorEnabled($user->id);

        return response()->json([
            'message' => 'Email 2FA enabled. Your next login will require a code.',
        ]);
    }


    // ── POST /api/auth/two-factor/disable (update existing) ───────
    public function disable(Request $request): JsonResponse
    {
        $user = auth()->user();

        if (!$user->two_factor_enabled) {
            return response()->json(['message' => '2FA is not enabled.'], 422);
        }

        DB::table('users')->where('id', $user->id)->update([
            'two_factor_enabled' => false,
            'two_factor_method'  => null,
            'two_factor_code'    => null,
            'two_factor_expires_at' => null,
            'two_factor_attempts'   => 0,
            'totp_secret'        => null,
            'totp_confirmed'     => false,
            'totp_backup_codes'  => null,
        ]);

        ActivityLogger::twoFactorDisabled($user->id);

        return response()->json(['message' => '2FA has been disabled.']);
    }

    // ── POST /api/auth/two-factor/backup-codes/regenerate ─────────
public function regenerateBackupCodes(Request $request): JsonResponse
{
    $request->validate([
        // Must prove they have the app by providing a valid code
        // Prevents someone with a stolen session from stealing new codes
        'code' => ['required', 'string', 'size:6'],
    ]);

    $user = auth()->user();

    if (!$user->two_factor_enabled || $user->two_factor_method !== 'totp') {
        return response()->json([
            'message' => 'TOTP 2FA is not enabled.',
        ], 422);
    }

    $google2fa = new \PragmaRX\Google2FA\Google2FA();

    try {
        $secret = decrypt($user->totp_secret);
    } catch (\Throwable) {
        return response()->json(['message' => 'TOTP config error.'], 500);
    }

    // Verify they actually have the app open right now
    if (!$google2fa->verifyKey($secret, $request->code, 1)) {
        return response()->json([
            'message' => 'Incorrect code. Cannot regenerate without valid app access.',
        ], 422);
    }

    // Generate fresh 8 backup codes
    $plainCodes  = [];
    $hashedCodes = [];

    for ($i = 0; $i < 8; $i++) {
        $plain         = bin2hex(random_bytes(5));
        $plainCodes[]  = $plain;
        $hashedCodes[] = Hash::make($plain);
    }

    DB::table('users')->where('id', $user->id)->update([
        'totp_backup_codes' => encrypt(json_encode($hashedCodes)),
    ]);

    ActivityLog::record(
        event:      'backup_codes_regenerated',
        userId:     $user->id,
        properties: ['note' => 'Admin regenerated backup codes'],
        ip:         config('request.ip'),
        userAgent:  config('request.user_agent')
    );

    return response()->json([
        'message'               => 'New backup codes generated. Old codes are now invalid.',
        'backup_codes_formatted'=> array_map(
            fn($c) => substr($c, 0, 5) . '-' . substr($c, 5),
            $plainCodes
        ),
    ]);
}

    // ── POST /api/auth/two-factor/email-fallback ──────────────────
// When admin lost phone — sends recovery code to their email
// Only works mid-login (requires valid temp token from password step)
public function emailFallback(Request $request): JsonResponse
{
    $request->validate([
        'two_factor_token' => ['required', 'string'],
    ]);

    try {
        $payload = decrypt($request->two_factor_token);
    } catch (\Throwable) {
        return response()->json([
            'message' => 'Invalid session. Please sign in again.',
        ], 422);
    }

    if (now()->timestamp > $payload['expires_at']) {
        return response()->json([
            'message' => 'Session expired. Please sign in again.',
        ], 422);
    }

    $user = User::find($payload['user_id']);
    if (!$user) {
        return response()->json(['message' => 'User not found.'], 404);
    }

    // Generate a standard email OTP code
    $plainCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

    DB::table('users')->where('id', $user->id)->update([
        'two_factor_code'       => Hash::make($plainCode),
        'two_factor_expires_at' => now()->addMinutes(10),
        'two_factor_attempts'   => 0,
    ]);

    try {
        Mail::to($user->email)->send(new TwoFactorCodeMail($plainCode));
    } catch (\Throwable $e) {
        Log::error('2FA fallback mail failed: ' . $e->getMessage());
    }

    ActivityLog::record(
        event:      'totp_email_fallback_used',
        userId:     $user->id,
        properties: ['note' => 'Admin used email fallback — possible phone loss'],
        ip:         config('request.ip'),
        userAgent:  config('request.user_agent')
    );

    // Issue a new temp token with method switched to 'email'
    // The verify endpoint reads this method and uses email OTP logic
    $newToken = encrypt([
        'user_id'    => $user->id,
        'expires_at' => now()->addMinutes(15)->timestamp,
        'method'     => 'email',
    ]);

    return response()->json([
        'message'          => 'Recovery code sent to your email.',
        'two_factor_token' => $newToken,   // frontend must update its stored token
        'two_factor_method'=> 'email',
    ]);
}
}