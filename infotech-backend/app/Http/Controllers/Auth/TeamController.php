<?php
namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Http\Controllers\ActivityLogController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;



class TeamController extends Controller
{
    // ── GET /api/admin/team ────────────────────────────────────────
    // Returns active members + removed members + pending invites
    public function index(): JsonResponse
    {
        // Active admins — deleted_at IS NULL (Eloquent default)
        $members = User::select([
                'id', 'name', 'email', 'role',
                'created_at', 'failed_login_attempts', 'locked_until',
            ])
            ->orderBy('created_at', 'asc')
            ->get()
            ->map(fn($u) => $this->formatMember($u, false));

        // Removed admins — withTrashed() includes soft-deleted rows
        // We filter to only show deleted ones with whereNotNull
        $removedMembers = User::withTrashed()
            ->whereNotNull('deleted_at')
            ->select(['id', 'name', 'email', 'role', 'created_at', 'deleted_at'])
            ->orderBy('deleted_at', 'desc')
            ->get()
            ->map(fn($u) => $this->formatMember($u, true));

        // Pending invites — unused and not expired
        $pendingInvites = DB::table('admin_invites')
            ->where('used', false)
            ->where('expires_at', '>', now())
            ->select(['id', 'email', 'expires_at', 'created_at'])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(fn($i) => [
                'id'        => $i->id,
                'email'     => $i->email,
                'expiresAt' => \Carbon\Carbon::parse($i->expires_at)->format('M d, Y H:i'),
                'sentAt'    => \Carbon\Carbon::parse($i->created_at)->format('M d, Y'),
            ]);

        return response()->json([
            'members'        => $members,
            'removedMembers' => $removedMembers,
            'pendingInvites' => $pendingInvites,
        ]);
    }

    // ── POST /api/admin/team/{user}/remove ─────────────────────────
    public function remove(Request $request, int $userId): JsonResponse
    {
        // withTrashed() needed in case they are already soft-deleted
        // without it, finding a deleted user returns null
        $targetUser = User::withTrashed()->findOrFail($userId);

        // authorize() calls UserPolicy::remove($currentAdmin, $targetUser)
        // If the policy returns false → Laravel throws 403 Forbidden automatically
        // We do not need to write the if/return ourselves
        $this->authorize('remove', $targetUser);
        // DB::transaction() — the new concept ─────────────────────
        // Everything inside this closure is treated as ONE operation.
        // If the soft delete succeeds but the log insert fails,
        // the soft delete is ROLLED BACK automatically.
        // Either BOTH happen or NEITHER happens.
        // This is critical for data integrity — you never want a
        // user removed without a log entry, or a log entry without
        // the user actually being removed.
        DB::transaction(function () use ($targetUser, $request) {

            // Soft delete — sets deleted_at to current timestamp
            // Eloquent's SoftDeletes trait provides this method
            $targetUser->delete();

            // Log the removal
            ActivityLogger::adminRemoved(
                auth()->id(),
                $targetUser->id,
                $targetUser->email
            );
        });

        return response()->json([
            'message' => "{$targetUser->name} has been removed successfully.",
        ]);
    }

    // ── POST /api/admin/team/{user}/restore ────────────────────────
    public function restore(int $userId): JsonResponse
    {
        // withTrashed() is required — without it findOrFail returns 404
        // for soft-deleted users because Eloquent filters them out
        $targetUser = User::withTrashed()->findOrFail($userId);

        $this->authorize('restore', $targetUser);

        DB::transaction(function () use ($targetUser) {
            // restore() sets deleted_at back to NULL
            // The account is immediately active again
            $targetUser->restore();

            // Log the restoration
            ActivityLogger::adminRestored(
                    auth()->id(),
                    $targetUser->id,
                    $targetUser->email
                );

        });

        return response()->json([
            'message' => "{$targetUser->name} has been restored successfully.",
        ]);
    }

    // ── DELETE /api/admin/team/invites/{id}/revoke ─────────────────
    public function revokeInvite(int $inviteId): JsonResponse
    {
        $this->authorize('revokeInvite', User::class);

        $invite = DB::table('admin_invites')->where('id', $inviteId)->first();

        if (!$invite) {
            return response()->json(['message' => 'Invite not found.'], 404);
        }

        if ($invite->used) {
            return response()->json(['message' => 'This invite was already used.'], 422);
        }

        DB::transaction(function () use ($invite, $inviteId) {
            // Mark as used — the link is now dead
            DB::table('admin_invites')
                ->where('id', $inviteId)
                ->update(['used' => true, 'updated_at' => now()]);

            ActivityLogger::inviteRevoked(
                auth()->id(),
                $invite->email
             );
        });

        return response()->json([
            'message' => "Invite for {$invite->email} has been revoked.",
        ]);
    }

    // ── Private helper ─────────────────────────────────────────────
    private function formatMember(User $user, bool $isRemoved): array
    {
        return [
            'id'             => $user->id,
            'name'           => $user->name,
            'email'          => $user->email,
            'role'           => $user->role,
            'memberSince'    => $user->created_at->format('M d, Y'),
            'isLocked'       => !$isRemoved &&
                                $user->locked_until &&
                                now()->isBefore($user->locked_until),
            'failedAttempts' => $isRemoved ? 0 : $user->failed_login_attempts,
            'isRemoved'      => $isRemoved,
            'removedAt'      => $isRemoved
                                ? $user->deleted_at->format('M d, Y')
                                : null,
        ];
    }
}