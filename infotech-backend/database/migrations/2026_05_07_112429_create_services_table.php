<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('services', function (Blueprint $table) {
            $table->id();

            // The service name — what shows on the invoice
            // e.g. "Réparation écran laptop", "Impression A4 couleur"
            $table->string('name');

            // Category helps filter and group in statistics
            // tech_repair  → physical repairs
            // tech_install → software installs, OS setup, drivers
            // tech_config  → network, email, router setup
            // printing     → all print jobs
            // other        → anything that doesn't fit
            $table->enum('category', [
                'tech_repair',
                'tech_install',
                'tech_config',
                'printing',
                'other',
            ]);

            // Optional longer description
            // e.g. "Includes diagnosis and parts if available"
            $table->text('description')->nullable();

            // Standard price in your currency (DT)
            // Stored as decimal(10,2) — supports up to 99,999,999.99
            // NEVER use float for money — floating point math has precision errors
            // e.g. float: 0.1 + 0.2 = 0.30000000000000004
            //      decimal: 0.1 + 0.2 = 0.30 exactly
            $table->decimal('price', 10, 2)->default(0);

            // Unit label — what one unit means for this service
            // e.g. "page" for printing, "heure" for hourly work, "unité" for fixed
            // Shown on invoice: "10 pages × 0.50 DT"
            $table->string('unit')->default('unité');

            // Hide service without deleting — useful for seasonal services
            // or services you temporarily don't offer
            $table->boolean('is_active')->default(true);

            $table->timestamps();
            $table->softDeletes();

            // Index category for fast filtering in statistics queries
            $table->index('category');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('services');
    }
};