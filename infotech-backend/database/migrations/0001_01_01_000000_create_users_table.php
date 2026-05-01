<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
// database/migrations/xxxx_create_users_table.php
public function up(): void
{
    Schema::create('users', function (Blueprint $table) {
        $table->id();
        $table->string('name');
        $table->string('email')->unique();
        $table->timestamp('email_verified_at')->nullable();
        $table->string('password');                          // bcrypt hash only
        $table->string('role')->default('admin');            // single role for now
        $table->integer('failed_login_attempts')->default(0); // brute-force tracking
        $table->timestamp('locked_until')->nullable();        // lockout expiry
        $table->string('password_reset_token')->nullable();   // hashed token
        $table->timestamp('password_reset_expires_at')->nullable();
        $table->rememberToken();
        $table->timestamps();
        $table->softDeletes();                               // never hard-delete users
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
