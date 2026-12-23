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
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('products')->restrictOnDelete();
            $table->string('type')->index();
            $table->string('input_unit_name');
            $table->integer('input_quantity');
            $table->unsignedInteger('conversion_factor');
            $table->integer('quantity_delta');
            $table->integer('stock_before');
            $table->integer('stock_after');
            $table->unsignedBigInteger('base_unit_cost');
            $table->foreignId('supplier_id')->nullable()->constrained('suppliers')->nullOnDelete();
            $table->nullableMorphs('reference');
            $table->string('notes')->nullable();
            $table->timestamp('occurred_at')->index();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->index(['product_id', 'occurred_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
