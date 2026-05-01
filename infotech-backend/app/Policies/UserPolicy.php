<?php
namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    // ── Can this admin remove THAT admin? ─────────────────────────
    // This method is called automatically by Laravel when you call
    // $this->authorize('remove', $targetUser) in the controller.
    // Laravel passes the currently logged-in user as $currentAdmin.
    public function remove(User $currentAdmin, User $targetUser): bool
    {
        // Rule 1 — you cannot remove yourself.
        // Without this, one wrong click locks you out of your own system.
        if ($currentAdmin->id === $targetUser->id) {
            return false;
        }

        // Rule 2 — you cannot remove an already-removed admin.
        // Prevents double-processing and confusing log entries.
        if ($targetUser->deleted_at !== null) {
            return false;
        }

        // Rule 3 — both must be admins.
        // Future-proofs the system if you add more roles later.
        if ($currentAdmin->role !== 'admin') {
            return false;
        }

        return true;
    }

    // ── Can this admin restore a removed admin? ────────────────────
    public function restore(User $currentAdmin, User $targetUser): bool
    {
        // Cannot restore yourself (you would not be removed anyway)
        if ($currentAdmin->id === $targetUser->id) {
            return false;
        }

        // Can only restore someone who IS actually soft-deleted
        if ($targetUser->deleted_at === null) {
            return false;
        }

        return true;
    }

    // ── Can this admin revoke a pending invite? ────────────────────
    // Note: this takes an array not a User model
    // because the invited person has no user account yet
    public function revokeInvite(User $currentAdmin): bool
    {
        return $currentAdmin->role === 'admin';
    }
}