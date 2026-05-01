<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
   public function up(): void
{
    Schema::create('admin_invites', function (Blueprint $table) {
        $table->id();

        // The email we are inviting — must match what they register with
        $table->string('email')->unique();

        // We store ONLY the hash — same pattern as password reset tokens
        // If DB leaks, plain token is never exposed
        $table->string('token');

        // Who sent the invite — audit trail
        $table->foreignId('invited_by')
              ->constrained('users')
              ->onDelete('cascade');

        // Token expires after 24 hours — short window reduces attack surface
        $table->timestamp('expires_at');

        // Track if invite was already used — prevents replay
        $table->boolean('used')->default(false);

        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('admin_invites');
    }
};
