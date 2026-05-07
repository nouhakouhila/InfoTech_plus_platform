<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {

            // Whether this admin has 2FA enabled or not.
            // Default false — admin opts in, not forced by default.
            // This lets you roll it out gradually.
            $table->boolean('two_factor_enabled')->default(false)->after('role');

            // The hashed OTP code we send to their email.
            // We NEVER store the plain code — same principle as
            // password reset tokens. If DB leaks, codes are useless.
            $table->string('two_factor_code')->nullable()->after('two_factor_enabled');

            // When the code expires — 10 minutes from generation.
            // Short window = less time for attacker to guess.
            $table->timestamp('two_factor_expires_at')->nullable()->after('two_factor_code');

            // How many wrong codes this admin entered for this code.
            // After 5 wrong attempts → block and force a new code.
            // Prevents brute-forcing the 6-digit space (1,000,000 combinations).
            $table->integer('two_factor_attempts')->default(0)->after('two_factor_expires_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'two_factor_enabled',
                'two_factor_code',
                'two_factor_expires_at',
                'two_factor_attempts',
            ]);
        });
    }
};