<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Database\Eloquent\SoftDeletes;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

   protected $fillable = [
    'name',
    'email',
    'password',
    'role',
    'failed_login_attempts', 
    'locked_until',            
    'password_reset_token',
    'password_reset_expires_at',
    'two_factor_enabled',        
    'two_factor_code',           
    'two_factor_expires_at',     
    'two_factor_attempts', 
    'two_factor_method',      // ← add
    'totp_secret',            // ← add
    'totp_confirmed',         // ← add
    'totp_backup_codes', 
];

    // NEVER expose these in API responses
    protected $hidden = [
        'password',
        'remember_token',
        'password_reset_token',   // ← hash of the token, never send to client
        'failed_login_attempts',
        'locked_until',
        'two_factor_code',           // ← add — NEVER expose the hash
        'two_factor_attempts',       // ← add — NEVER expose the attempts
        'totp_secret',            // ← add — NEVER expose the secret
        'totp_backup_codes', 
    ];

    protected $casts = [
        'email_verified_at'          => 'datetime',
        'locked_until'               => 'datetime',
        'password_reset_expires_at'  => 'datetime',
        'two_factor_enabled'        => 'boolean',   // ← add
        'two_factor_expires_at'     => 'datetime', 
        'totp_confirmed'            => 'boolean',
        'password'                   => 'hashed',   // auto-hash on assignment (Laravel 10+)
    ];

    // Helper: is this account currently locked?
    public function isLocked(): bool
    {
        return $this->locked_until && $this->locked_until->isFuture();
    }

    // Helper: record a failed attempt, lock after 10
    public function recordFailedLogin(): void
    {
        $this->increment('failed_login_attempts');
        if ($this->failed_login_attempts >= 10) {
            $this->locked_until = now()->addMinutes(15);
            $this->save();
        }
    }

    // Helper: clear failed attempts on successful login
    public function clearFailedLogins(): void
    {
        $this->update([
            'failed_login_attempts' => 0,
            'locked_until'          => null,
        ]);
    }
}