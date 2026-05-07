<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\TwoFactorCodeMail;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;

class LoginController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $user = User::where('email', $request->email)->first();

        // ── Lockout check ──────────────────────────────────────────
        if ($user && $user->isLocked()) {
            ActivityLogger::loginFailed($request->email);
            $minutes = now()->diffInMinutes($user->locked_until);
            return response()->json([
                'message' => "Account locked. Try again in {$minutes} minutes.",
            ], 423);
        }

        // ── Credential check ───────────────────────────────────────
        if (!$user || !Hash::check($request->password, $user->password)) {
            if ($user) {
                $user->recordFailedLogin();
                if ($user->fresh()->isLocked()) {
                    ActivityLogger::accountLocked($user->id, $user->email);
                }
            }
            ActivityLogger::loginFailed($request->email);
            return response()->json([
                'message' => 'These credentials do not match our records.',
            ], 401);
        }

        // ── Credentials correct ────────────────────────────────────
        $user->clearFailedLogins();

        // ── 2FA check ──────────────────────────────────────────────
        // If this admin has 2FA enabled, we do NOT log them in yet.
        // We send a code to their email and return a temporary token.
       if ($user->two_factor_enabled) {

    // Route to correct 2FA method
    if ($user->two_factor_method === 'totp' && $user->totp_confirmed) {
        // TOTP — no email needed, user opens their app
        // We just return the temp token and tell frontend
        // which method to show
        $tempToken = encrypt([
            'user_id'    => $user->id,
            'expires_at' => now()->addMinutes(15)->timestamp,
            'method'     => 'totp',
        ]);

        ActivityLogger::twoFactorCodeSent($user->id);

        return response()->json([
            'message'             => 'Open your authenticator app.',
            'requires_two_factor' => true,
            'two_factor_method'   => 'totp',
            'two_factor_token'    => $tempToken,
        ], 202);
    }

    // Email OTP — send the code
    return $this->sendTwoFactorCode($user);
}
        // ── No 2FA — complete login normally ──────────────────────
        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();
        ActivityLogger::loginSuccess($user->id, $user->email);

        return response()->json([
            'message' => 'Login successful.',
            'user'    => $user,
        ]);
    }

    // ── Generate and send the 2FA code ────────────────────────────
private function sendTwoFactorCode(User $user): JsonResponse
{
    $plainCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

    DB::table('users')->where('id', $user->id)->update([
        'two_factor_code'       => Hash::make($plainCode),
        'two_factor_expires_at' => now()->addMinutes(10),
        'two_factor_attempts'   => 0,
    ]);

    try {
        Mail::to($user->email)->send(new TwoFactorCodeMail($plainCode));
    } catch (\Throwable $e) {
        Log::error('2FA mail failed: ' . $e->getMessage());
    }

    ActivityLogger::twoFactorCodeSent($user->id);

    $tempToken = encrypt([
        'user_id'    => $user->id,
        'expires_at' => now()->addMinutes(15)->timestamp,
        'method'     => 'email',    // ← add method to payload
    ]);

    return response()->json([
        'message'             => 'Verification code sent to your email.',
        'requires_two_factor' => true,
        'two_factor_method'   => 'email',   // ← tell frontend which method
        'two_factor_token'    => $tempToken,
    ], 202);
}
}