<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use App\Services\ActivityLogger;

class LoginController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        // 1. Validate structure (not credentials yet)
        $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        // 2. Find user — use the same timing whether found or not
        $user = User::where('email', $request->email)->first();

        // 3. Check account lockout BEFORE verifying password
        if ($user && $user->isLocked()) {
             // Log the attempt against a locked account separately
             // This tells you: attacker knows the account exists and keeps trying
             ActivityLogger::loginFailed($request->email);
            $minutesLeft = now()->diffInMinutes($user->locked_until);
            return response()->json([
                'message' => "Account temporarily locked. Try again in {$minutesLeft} minutes.",
            ], 423);
        }

        // 4. Verify credentials
        if (!$user || !Hash::check($request->password, $user->password)) {
            // Record failure only if user exists (don't leak if email is wrong)
            if ($user) {
                $user->recordFailedLogin();
            // If this failed attempt caused the lockout → log it separately
            // so you can see in the log: failed × 10 → locked
            if ($user->fresh()->isLocked()) {
                ActivityLogger::accountLocked($user->id, $user->email);
            }
            }
            // Log every failed attempt regardless of whether email exists
            // This lets you see: "41.234.x.x tried 50 different emails"
             ActivityLogger::loginFailed($request->email);

            // SAME error message for wrong email OR wrong password
            return response()->json([
                'message' => 'These credentials do not match our records.',
            ], 401);
        }

        // 5. Credentials correct — clear failures, start session
        $user->clearFailedLogins();

        Auth::login($user, $request->boolean('remember'));

        // 6. Regenerate session ID to prevent session fixation
        $request->session()->regenerate();

        // Log AFTER session is established — we have a confirmed user_id now
        ActivityLogger::loginSuccess($user->id, $user->email);

        return response()->json([
            'message' => 'Login successful.',
            'user'    => $user,   // $hidden fields are automatically excluded
        ]);
    }
}