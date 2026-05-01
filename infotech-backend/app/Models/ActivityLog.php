<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityLog extends Model
{
    // Tell Laravel this model has NO updated_at column.
    // Without this, Laravel tries to set updated_at on every save
    // and crashes because the column does not exist.
    public $timestamps = false;

    // We manually set created_at — Laravel won't auto-manage it
    // because we turned off $timestamps above.
    // We add it to fillable so we can set it explicitly.
    protected $fillable = [
        'user_id',
        'event',
        'properties',
        'ip_address',
        'user_agent',
        'created_at',
    ];

    protected $casts = [
        // Cast properties from JSON string to PHP array automatically.
        // This means when you read $log->properties you get an array,
        // not a raw JSON string — much easier to work with.
        'properties' => 'array',
        'created_at' => 'datetime',
    ];

    // Relationship: which user caused this event
    // Returns null for events with no user (e.g. failed login)
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // ── The core method — this is how ALL logging happens ──────────────
    // Static method means you call it as ActivityLog::record(...)
    // without needing to instantiate the model first.
    // Every controller, observer, and middleware uses this one method.
    // Having ONE place where logging happens means:
    //   - consistent format across all events
    //   - easy to add global behavior (e.g. alerting) later
    public static function record(
        string  $event,
        ?int    $userId     = null,
        array   $properties = [],
        ?string $ip         = null,
        ?string $userAgent  = null
    ): void {
        // DB::table() instead of self::create() for the same reason
        // we used it in ForgotPasswordController —
        // bypasses any Eloquent model casting that could interfere
        \DB::table('activity_logs')->insert([
            'user_id'    => $userId,
            'event'      => $event,

            // json_encode the properties array into a JSON string for storage
            // The $casts on the model handles decoding when reading
            'properties' => json_encode($properties),

            'ip_address' => $ip,
            'user_agent' => $userAgent,
            'created_at' => now(),
        ]);
    }
}