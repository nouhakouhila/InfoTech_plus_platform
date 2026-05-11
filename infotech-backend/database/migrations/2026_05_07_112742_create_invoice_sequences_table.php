<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // This table has exactly ONE row per year
        // It tracks the last invoice number used that year
        // so numbers are always sequential and never repeat
        Schema::create('invoice_sequences', function (Blueprint $table) {
            $table->id();

            // Which year this sequence belongs to
            // e.g. 2026
            $table->year('year')->unique();

            // The last number issued this year
            // Starts at 0 — first invoice of the year becomes 1
            // e.g. last_number = 7 means INF-2026-0007 was the last invoice
            $table->integer('last_number')->default(0);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_sequences');
    }
};