<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();

            // Who recorded this sale — links to admin user
            // nullable because if admin is deleted, transactions stay
            $table->foreignId('user_id')
                  ->nullable()
                  ->constrained('users')
                  ->onDelete('set null');

            // Whether this transaction is a service or product sale
            $table->enum('type', ['service', 'product']);

            // The ID of the service or product sold
            // We use nullable because the service/product might be
            // deleted later — but we keep the transaction record
            $table->unsignedBigInteger('reference_id')->nullable();

            // SNAPSHOT: copy the name at time of sale
            // If you rename "Impression A4" to "Print A4" next month,
            // old transactions still show the original name
            // This is how every real accounting system works
            $table->string('reference_name');

            // How many units — 1 for most services, more for products
            $table->integer('quantity')->default(1);

            // The actual price charged per unit
            // Pre-filled from catalog but admin can change it
            // e.g. you gave a 10% discount — you change it here
            $table->decimal('unit_price', 10, 2);

            // quantity × unit_price — stored for fast querying
            // Without this, every statistics query would calculate it on the fly
            $table->decimal('total_price', 10, 2);

            // SNAPSHOT: copy of buy_price at time of sale
            // Used to calculate profit: total_price - (buy_price × quantity)
            // For services this is 0 (no direct cost)
            // For products this is what you paid per unit
            $table->decimal('buy_price', 10, 2)->default(0);

            // Optional client info — filled when invoice is requested
            $table->string('client_name')->nullable();
            $table->string('client_phone')->nullable();
            $table->text('client_address')->nullable();

            // Optional notes about this transaction
            // e.g. "Client needs to pick up tomorrow"
            $table->text('notes')->nullable();

            // Invoice fields — null until client requests an invoice
            $table->string('invoice_number')->nullable()->unique();
            $table->boolean('invoice_requested')->default(false);
            $table->timestamp('invoiced_at')->nullable();

            // When the sale actually happened
            // Admin can set this to a past time if they forgot to record it
            $table->timestamp('sold_at')->useCurrent();

            // Only created_at — transactions are immutable, no updated_at
            // If you made a mistake, void it and create a correction
            $table->timestamp('created_at')->useCurrent();

            // Indexes for the most common query patterns:
            $table->index('type');              // filter by service/product
            $table->index('sold_at');           // filter by date range
            $table->index('invoice_number');    // find by invoice number
            $table->index('reference_id');      // "all sales of this product"
            $table->index('user_id');           // "sales by this admin"
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('transactions');
    }
};