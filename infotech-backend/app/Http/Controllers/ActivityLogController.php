<?php
namespace App\Http\Controllers;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class ActivityLogController extends Controller
{
   public function index(Request $request): JsonResponse
{
    $query = ActivityLog::with('user:id,name,email')
        ->orderBy('created_at', 'desc');

    // Filter by severity group
    // The frontend sends ?severity=error and we map it to event codes
    // This way the frontend thinks in "severity" but the DB stores "events"
    if ($request->filled('severity')) {
        $map = [
            'error'   => ['login_failed', 'account_locked', 'admin_removed'],
            'warning' => ['password_reset_requested', 'session_expired'],
            'success' => ['login_success', 'admin_registered', 'password_reset_completed'],
            'info'    => ['logout', 'admin_invited'],
        ];
        $events = $map[$request->severity] ?? [];
        if (!empty($events)) {
            // whereIn checks if the event column value is in the array
            // e.g. WHERE event IN ('login_failed', 'account_locked', 'admin_removed')
            $query->whereIn('event', $events);
        }
    }

    // Filter by specific event type
    if ($request->filled('event')) {
        $query->where('event', $request->event);
    }

    // Filter by user id
    if ($request->filled('user_id')) {
        $query->where('user_id', $request->user_id);
    }

    // Filter by date range — from start of the selected day
    if ($request->filled('date_from')) {
        // startOfDay = 00:00:00 so we include the whole day
        $query->whereDate('created_at', '>=', $request->date_from);
    }

    if ($request->filled('date_to')) {
        // endOfDay = 23:59:59 so we include the whole day
        $query->whereDate('created_at', '<=', $request->date_to);
    }

    // Filter by IP address — useful for tracking a specific attacker
    if ($request->filled('ip')) {
        $query->where('ip_address', 'like', '%' . $request->ip . '%');
    }

    $logs = $query->paginate(15)->through(function ($log) {
        return [
            'id'         => $log->id,
            'event'      => $log->event,
            'label'      => $this->eventLabel($log->event),
            'severity'   => $this->eventSeverity($log->event),
            'properties' => $log->properties ?? [],
            'ip_address' => $log->ip_address,
            'user_agent' => $this->parseUserAgent($log->user_agent),
            'user'       => $log->user ? [
                'id'    => $log->user->id,
                'name'  => $log->user->name,
                'email' => $log->user->email,
            ] : null,
            'time_ago'   => $log->created_at->diffForHumans(),
            'created_at' => $log->created_at->format('M d, Y H:i:s'),
        ];
    });

    // Also return summary counts for the tab badges
    // We run this as a separate query so filters don't affect the counts
    $counts = ActivityLog::selectRaw("
        SUM(CASE WHEN event IN ('login_failed','account_locked','admin_removed') THEN 1 ELSE 0 END) as error_count,
        SUM(CASE WHEN event IN ('login_success','admin_registered','password_reset_completed') THEN 1 ELSE 0 END) as success_count,
        SUM(CASE WHEN event IN ('password_reset_requested','session_expired') THEN 1 ELSE 0 END) as warning_count,
        SUM(CASE WHEN event IN ('logout','admin_invited') THEN 1 ELSE 0 END) as info_count,
        COUNT(*) as total_count
    ")->first();

    return response()->json([
        'logs'   => $logs,
        'counts' => $counts,
    ]);
}

    // Maps event codes to human-readable labels
    private function eventLabel(string $event): string
    {
        return match($event) {
            'login_success'            => 'Successful login',
            'login_failed'             => 'Failed login attempt',
            'account_locked'           => 'Account locked',
            'logout'                   => 'Logged out',
            'password_reset_requested' => 'Password reset requested',
            'password_reset_completed' => 'Password reset completed',
            'admin_invited'            => 'Admin invited',
            'admin_registered'         => 'New admin registered',
            'admin_removed'            => 'Admin removed',
            'session_expired'          => 'Session expired',
            'admin_restored' => 'Admin account restored',
            'invite_revoked' => 'Invite revoked',
            'two_factor_code_sent' => '2FA code sent',
            'two_factor_verified'  => '2FA verification successful',
            'two_factor_failed'    => '2FA wrong code attempt',
            'two_factor_enabled'   => '2FA enabled',
            'two_factor_disabled'  => '2FA disabled',
            default                    => ucfirst(str_replace('_', ' ', $event)),
        };
    }

    // Maps event codes to severity levels for color-coding
    // error = red, warning = amber, success = green, info = blue
    private function eventSeverity(string $event): string
    {
        return match($event) {
            'login_failed',
            'account_locked',
            'admin_removed'            => 'error',

            'password_reset_requested',
            'session_expired'          => 'warning',

            'login_success',
            'admin_registered',
            'password_reset_completed' => 'success',
            'admin_restored' => 'info',
            'invite_revoked' => 'warning',
            'two_factor_code_sent' => 'info',
            'two_factor_verified'  => 'success',
            'two_factor_failed'    => 'error',
            'two_factor_enabled'   => 'success',
            'two_factor_disabled'  => 'warning',

            default                    => 'info',
        };
    }

    // Simplifies the user agent string for display
    // "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36
    //  (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    // becomes → "Chrome · Windows"
    private function parseUserAgent(?string $ua): string
    {
        if (!$ua) return 'Unknown';

        $browser = 'Unknown';
        $os      = 'Unknown';

        // Detect browser — order matters, check specific ones first
        if (str_contains($ua, 'Edg'))    $browser = 'Edge';
        elseif (str_contains($ua, 'Chrome'))  $browser = 'Chrome';
        elseif (str_contains($ua, 'Firefox')) $browser = 'Firefox';
        elseif (str_contains($ua, 'Safari'))  $browser = 'Safari';
        elseif (str_contains($ua, 'curl'))    $browser = 'curl';    // API client/hacker

        // Detect OS
        if (str_contains($ua, 'Windows'))     $os = 'Windows';
        elseif (str_contains($ua, 'Mac'))     $os = 'macOS';
        elseif (str_contains($ua, 'Linux'))   $os = 'Linux';
        elseif (str_contains($ua, 'Android')) $os = 'Android';
        elseif (str_contains($ua, 'iPhone'))  $os = 'iPhone';

        return "{$browser} · {$os}";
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
}