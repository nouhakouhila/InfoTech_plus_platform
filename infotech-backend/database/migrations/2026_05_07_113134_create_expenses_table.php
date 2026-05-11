<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();

            $table->foreignId('user_id')
                  ->nullable()
                  ->constrained('users')
                  ->onDelete('set null');

            $table->enum('category', [
                'utilities',   // wifi, electricity, water
                'rent',        // shop rent
                'supplies',    // office supplies, cleaning products
                'equipment',   // tools, hardware purchases for the shop
                'salary',      // employee payments
                'transport',   // delivery, travel
                'maintenance', // repairs to shop equipment
                'other',
            ]);

            // What was this expense for
            // e.g. "Facture Topnet Avril 2026", "Encre imprimante"
            $table->string('description');

            // How much was spent
            $table->decimal('amount', 10, 2);

            // Optional receipt/proof reference
            $table->string('reference')->nullable();

            $table->text('notes')->nullable();

            // When the money was actually spent
            // Admin can set past dates for old expenses they forgot to record
            $table->date('spent_at');

            $table->timestamps();
            $table->softDeletes();

            $table->index('category');
            $table->index('spent_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};