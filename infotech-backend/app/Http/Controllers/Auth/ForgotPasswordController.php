<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetMail;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use App\Services\ActivityLogger;

class ForgotPasswordController extends Controller
{
    public function send(Request $request): JsonResponse
{
    $request->validate(['email' => ['required', 'email']]);

    ActivityLogger::passwordResetRequested($request->email);

    $genericResponse = response()->json([
        'message' => 'If that email is registered, you will receive a reset link shortly.',
    ]);

    $user = User::where('email', $request->email)->first();

    if (!$user) {
        Log::debug('RESET DEBUG: User not found for email: ' . $request->email);
        return $genericResponse;
    }

    // Log what user was found
    Log::debug('RESET DEBUG: Found user ID: ' . $user->id . ' email: ' . $user->email);

    $plainToken = Str::random(64);

    // Log before update
    Log::debug('RESET DEBUG: About to run DB update for user ID: ' . $user->id);

    $affected = DB::table('users')
        ->where('id', $user->id)
        ->update([
            'password_reset_token'      => Hash::make($plainToken),
            'password_reset_expires_at' => now()->addMinutes(60),
        ]);

    // Log rows affected
    Log::debug('RESET DEBUG: DB update affected rows: ' . $affected);

    // Read back immediately after update
    $check = DB::table('users')
        ->where('id', $user->id)
        ->select('password_reset_token', 'password_reset_expires_at')
        ->first();

    Log::debug('RESET DEBUG: Immediate readback token: ' . ($check->password_reset_token ?? 'NULL'));
    Log::debug('RESET DEBUG: Immediate readback expires: ' . ($check->password_reset_expires_at ?? 'NULL'));

    $resetUrl = env('FRONTEND_URL')
        . '/reset-password?token=' . $plainToken
        . '&email=' . urlencode($user->email);

    try {
        Mail::to($user->email)->send(new PasswordResetMail($resetUrl));
        Log::debug('RESET DEBUG: Mail sent successfully');
    } catch (\Throwable $e) {
        Log::error('RESET DEBUG: Mail failed: ' . $e->getMessage());
    }

    return $genericResponse;
}
}