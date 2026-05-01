<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use App\Services\ActivityLogger;

class RegisterController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'name'  => ['required', 'string', 'max:255'],
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],

            // Strong password — same rules as reset password
            'password' => [
                'required',
                'confirmed',
                Password::min(12)
                    ->mixedCase()   // upper + lower case
                    ->numbers()     // at least one number
                    ->symbols()     // at least one symbol
                    ->uncompromised(), // checks HaveIBeenPwned — rejects leaked passwords
            ],
            'password_confirmation' => ['required'],
        ]);

        // Step 1 — find the invite by email using raw DB
        $invite = DB::table('admin_invites')
            ->where('email', $request->email)
            ->first();

        // Step 2 — validate every condition
        // We check ALL of them before giving any specific error
        // This prevents attackers from learning which check failed
        if (
            !$invite ||
            $invite->used ||
            now()->isAfter($invite->expires_at) ||
            !Hash::check($request->token, $invite->token)
        ) {
            return response()->json([
                'message' => 'This invite link is invalid or has expired.',
            ], 422);
        }

        // Step 3 — check email not already taken
        // (race condition guard — someone might register between invite send and use)
        if (User::where('email', $request->email)->exists()) {
            return response()->json([
                'message' => 'This email is already registered.',
            ], 422);
        }

        // Step 4 — create the user
        // Hash::make() because 'hashed' cast on User model
        // can behave unexpectedly — explicit is safer
        $user = User::create([
            'name'              => $request->name,
            'email'             => $request->email,
            'password'          => Hash::make($request->password),
            'role'              => 'admin',
            'email_verified_at' => now(), // pre-verified — invite IS the verification
        ]);

        ActivityLogger::adminRegistered($user->id, $user->email);


        // Step 5 — mark invite as used immediately
        // Same one-time-use pattern as password reset tokens
        // Prevents replay: invite link is dead after first use
        DB::table('admin_invites')
            ->where('id', $invite->id)
            ->update([
                'used'       => true,
                'updated_at' => now(),
            ]);

        return response()->json([
            'message' => 'Account created successfully. You can now sign in.',
            'user'    => [
                'id'    => $user->id,
                'name'  => $user->name,
                'email' => $user->email,
                'role'  => $user->role,
            ],
        ], 201);
    }
}
