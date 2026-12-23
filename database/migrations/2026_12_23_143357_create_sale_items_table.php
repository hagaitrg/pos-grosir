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
        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained('sales')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->foreignId('product_unit_id')->nullable()->constrained('product_units')->nullOnDelete();
            $table->string('product_name_snapshot');
            $table->string('unit_name_snapshot');
            $table->unsignedInteger('conversion_factor_snapshot');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('base_quantity');
            $table->unsignedBigInteger('base_unit_cost_snapshot');
            $table->unsignedBigInteger('unit_price_snapshot');
            $table->unsignedBigInteger('subtotal');
            $table->unsignedBigInteger('total_cost');
            $table->bigInteger('profit');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sale_items');
    }
};
