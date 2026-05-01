<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Support\Facades\DB;
use App\Services\ActivityLogger;

class ResetPasswordController extends Controller
{
    public function reset(Request $request): JsonResponse
    {
        $request->validate([
            'email'                 => ['required', 'email'],
            'token'                 => ['required', 'string'],
            'password'              => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()->uncompromised()],
            'password_confirmation' => ['required'],
        ]);

        $user = User::where('email', $request->email)->first();

        // Check 1: user exists
        // Check 2: token not expired
        // Check 3: token hash matches
        if (
            !$user ||
            !$user->password_reset_expires_at ||
            now()->isAfter($user->password_reset_expires_at) ||
            !Hash::check($request->token, $user->password_reset_token)
        ) {
            return response()->json([
                'message' => 'This password reset link is invalid or has expired.',
            ], 422);
        }

        // All good — update password and INVALIDATE the token immediately
        DB::table('users')->where('id', $user->id)->update([
        'password'                   => Hash::make($request->password),
        'password_reset_token'       => null,
        'password_reset_expires_at'  => null,
        'failed_login_attempts'      => 0,
        'locked_until'               => null,
    ]);
        ActivityLogger::passwordResetCompleted($user->id);

        return response()->json([
            'message' => 'Password reset successfully. You can now log in.',
        ]);
    }
}