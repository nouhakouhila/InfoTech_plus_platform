<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\AdminInviteMail;
use App\Models\AdminInvite;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use App\Services\ActivityLogger;

class InviteController extends Controller
{
    public function send(Request $request): JsonResponse
    {
        $request->validate([
            'email' => [
                'required',
                'email',
                // Email must NOT already exist as a user
                'unique:users,email',
                // Email must NOT already have a pending invite
                'unique:admin_invites,email',
            ],
        ]);

        // Generate cryptographically secure plain token
        // 64 chars → 384 bits of entropy → practically unguessable
        $plainToken = Str::random(64);

        // Use DB::table() directly — avoids any Eloquent cast issues
        // we discovered during the password reset debugging
        DB::table('admin_invites')->insert([
            'email'      => $request->email,

            // Store ONLY the hash — attacker with DB access
            // cannot use this to accept the invite
            'token'      => Hash::make($plainToken),

            // Record who sent it — for audit trail
            'invited_by' => auth()->id(),

            // 24 hour expiry — long enough to be useful,
            // short enough to limit exposure if email is intercepted
            'expires_at' => now()->addHours(24),

            'used'       => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        ActivityLogger::adminInvited(auth()->id(), $request->email);


        // The invite URL contains the PLAIN token — only the email recipient has it
        $inviteUrl = env('FRONTEND_URL')
            . '/register?token=' . $plainToken
            . '&email=' . urlencode($request->email);

        try {
            Mail::to($request->email)->send(new AdminInviteMail($inviteUrl));
        } catch (\Throwable $e) {
            // Mail failed — but the invite record exists
            // Log the URL so admin can manually share it during development
            Log::error('Invite mail failed: ' . $e->getMessage());
            Log::debug('INVITE URL (manual): ' . $inviteUrl);
        }

        return response()->json([
            'message' => 'Invite sent to ' . $request->email,
        ], 201);
    }
}