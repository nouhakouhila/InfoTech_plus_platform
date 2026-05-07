<?php
namespace App\Services;

use App\Models\ActivityLog;

class ActivityLogger
{
    // ── Helper — reads IP and user agent from the global config
    // we set in CaptureRequestContext middleware
    private static function ip(): ?string
    {
        return config('request.ip');
    }

    private static function ua(): ?string
    {
        return config('request.user_agent');
    }

    // ── Auth events ────────────────────────────────────────────────

    // Called when admin successfully logs in
    // Properties: email logged so you know which account even if user_id changes
    public static function loginSuccess(int $userId, string $email): void
    {
        ActivityLog::record(
            event:      'login_success',
            userId:     $userId,
            properties: ['email' => $email],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // Called on every wrong password attempt
    // user_id is null because we don't know yet if the email is valid
    // We store the attempted email in properties for forensic purposes
    public static function loginFailed(string $attemptedEmail): void
    {
        ActivityLog::record(
            event:      'login_failed',
            userId:     null,      // no confirmed user — could be anyone
            properties: ['attempted_email' => $attemptedEmail],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // Called when the account lockout triggers (10 failed attempts)
    public static function accountLocked(int $userId, string $email): void
    {
        ActivityLog::record(
            event:      'account_locked',
            userId:     $userId,
            properties: [
                'email'       => $email,
                'locked_until'=> now()->addMinutes(15)->toDateTimeString(),
            ],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // Called on logout
    public static function logout(int $userId): void
    {
        ActivityLog::record(
            event:  'logout',
            userId: $userId,
            ip:     self::ip(),
            userAgent: self::ua()
        );
    }

    // ── Password events ────────────────────────────────────────────

    public static function passwordResetRequested(string $email): void
    {
        ActivityLog::record(
            event:      'password_reset_requested',
            userId:     null,   // user not authenticated yet
            properties: ['email' => $email],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    public static function passwordResetCompleted(int $userId): void
    {
        ActivityLog::record(
            event:  'password_reset_completed',
            userId: $userId,
            ip:     self::ip(),
            userAgent: self::ua()
        );
    }

    // ── Admin management events ────────────────────────────────────

    // Called when an existing admin invites a new one
    public static function adminInvited(int $invitedBy, string $invitedEmail): void
    {
        ActivityLog::record(
            event:      'admin_invited',
            userId:     $invitedBy,
            properties: ['invited_email' => $invitedEmail],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // Called when the invited person accepts and creates their account
    public static function adminRegistered(int $newUserId, string $email): void
    {
        ActivityLog::record(
            event:      'admin_registered',
            userId:     $newUserId,
            properties: ['email' => $email],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // Called when an admin account is deactivated
    public static function adminRemoved(int $removedBy, int $removedUserId, string $email): void
    {
        ActivityLog::record(
            event:      'admin_removed',
            userId:     $removedBy,
            properties: [
                'removed_user_id' => $removedUserId,
                'removed_email'   => $email,
            ],
            ip:         self::ip(),
            userAgent:  self::ua()
        );
    }

    // ── Session events ─────────────────────────────────────────────

    // Called when session expires due to inactivity (we build this next)
    public static function sessionExpired(int $userId): void
    {
        ActivityLog::record(
            event:  'session_expired',
            userId: $userId,
            ip:     self::ip(),
            userAgent: self::ua()
        );
    }

    public static function adminRestored(int $restoredBy, int $restoredUserId, string $email): void
{
    ActivityLog::record(
        event:      'admin_restored',
        userId:     $restoredBy,
        properties: [
            'restored_user_id' => $restoredUserId,
            'restored_email'   => $email,
        ],
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

public static function inviteRevoked(int $revokedBy, string $email): void
{
    ActivityLog::record(
        event:      'invite_revoked',
        userId:     $revokedBy,
        properties: ['revoked_email' => $email],
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

// Called when 2FA code is sent to email
public static function twoFactorCodeSent(int $userId): void
{
    ActivityLog::record(
        event:     'two_factor_code_sent',
        userId:    $userId,
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

// Called on successful 2FA verification → full login complete
public static function twoFactorVerified(int $userId): void
{
    ActivityLog::record(
        event:     'two_factor_verified',
        userId:    $userId,
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

// Called when wrong code is entered
public static function twoFactorFailed(int $userId): void
{
    ActivityLog::record(
        event:     'two_factor_failed',
        userId:    $userId,
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

// Called when 2FA is enabled by an admin
public static function twoFactorEnabled(int $userId): void
{
    ActivityLog::record(
        event:     'two_factor_enabled',
        userId:    $userId,
        ip:        self::ip(),
        userAgent: self::ua()
    );
}

// Called when 2FA is disabled by an admin
public static function twoFactorDisabled(int $userId): void
{
    ActivityLog::record(
        event:     'two_factor_disabled',
        userId:    $userId,
        ip:        self::ip(),
        userAgent: self::ua()
    );
}
}