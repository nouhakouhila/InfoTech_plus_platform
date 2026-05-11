<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();

            $table->string('name');
            // e.g. "Câble USB-C 1m", "Cartouche encre HP 302", "Papier A4 80g"

            $table->enum('category', [
                'cables',        // cables, adapters, connectors
                'ink',           // printer ink, toner
                'paper',         // paper, photo paper
                'storage',       // USB drives, memory cards, hard drives
                'accessories',   // mice, keyboards, laptop bags
                'components',    // RAM, batteries, screens
                'other',
            ]);

            $table->text('description')->nullable();

            // What YOU paid per unit — your cost
            // Used to calculate real profit per sale
            // e.g. you bought USB cable for 5 DT
            $table->decimal('buy_price', 10, 2)->default(0);

            // What you CHARGE the client per unit
            // e.g. you sell USB cable for 12 DT → profit = 7 DT
            $table->decimal('sell_price', 10, 2)->default(0);

            // How many units you currently have in stock
            // This decrements automatically on every sale
            $table->integer('stock_quantity')->default(0);

            // Alert threshold — dashboard shows warning when stock
            // drops below this number
            // e.g. min_stock = 3 means "warn me when I have less than 3"
            $table->integer('min_stock')->default(5);

            // Unit of measurement for display purposes
            // e.g. "pièce", "ramette", "cartouche"
            $table->string('unit')->default('pièce');

            $table->boolean('is_active')->default(true);

            $table->timestamps();
            $table->softDeletes();

            $table->index('category');
            $table->index('stock_quantity');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};