<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();

            // WHO did the action
            // Nullable because some events happen before login
            // e.g. failed login attempt — no user_id exists yet
            // onDelete('set null') means if admin is deleted,
            // their log entries stay but user_id becomes null
            // We NEVER delete log entries — that defeats the purpose
            $table->foreignId('user_id')
                  ->nullable()
                  ->constrained('users')
                  ->onDelete('set null');

            // WHAT happened — a short machine-readable code
            // e.g. 'login_success', 'login_failed', 'admin_created'
            // We use snake_case codes so the frontend can color-code them
            $table->string('event');

            // EXTRA DETAILS about the event in JSON format
            // e.g. {"email": "test@x.com", "reason": "wrong password"}
            // JSON is flexible — each event type can store different data
            // without needing separate columns for everything
            $table->json('properties')->nullable();

            // WHERE the request came from
            // VARCHAR 45 because IPv6 addresses are up to 45 characters
            // e.g. "2001:0db8:85a3:0000:0000:8a2e:0370:7334"
            $table->string('ip_address', 45)->nullable();

            // WHICH browser/device made the request
            // Helps detect: "login from Chrome Windows" vs
            // next day "login from curl/Linux" — suspicious
            $table->string('user_agent')->nullable();

            // WHEN it happened
            // We only use created_at — NO updated_at
            // updated_at would imply rows can be modified — they cannot
            $table->timestamp('created_at')->useCurrent();

            // Indexes speed up the most common queries:
            // "show me all events for user X" → user_id index
            // "show me all login_failed events" → event index
            // "show me events from the last 24h" → created_at index
            $table->index('user_id');
            $table->index('event');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
    }
};