<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {

            // Which 2FA method the admin chose
            // null    = 2FA not enabled
            // 'email' = email OTP (what we already built)
            // 'totp'  = authenticator app
            $table->string('two_factor_method')
                  ->nullable()
                  ->after('two_factor_enabled');

            // The TOTP secret key — stored encrypted in DB
            // This is the shared secret between the app and server
            // MUST be kept secret — if leaked, attacker can generate codes
            // We encrypt it with Laravel's encrypt() before storing
            $table->text('totp_secret')
                  ->nullable()
                  ->after('two_factor_method');

            // Whether the admin has confirmed their TOTP setup
            // Setup flow: generate secret → show QR → admin scans
            // → admin enters first code to CONFIRM it works
            // → only then do we mark confirmed = true
            // This prevents admins from getting locked out by
            // setting up 2FA with a wrong scan
            $table->boolean('totp_confirmed')
                  ->default(false)
                  ->after('totp_secret');

            // JSON array of hashed backup codes
            // e.g. ["hash1", "hash2", "hash3" ...]
            // We store hashes — never plain codes
            $table->text('totp_backup_codes')
                  ->nullable()
                  ->after('totp_confirmed');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'two_factor_method',
                'totp_secret',
                'totp_confirmed',
                'totp_backup_codes',
            ]);
        });
    }
};