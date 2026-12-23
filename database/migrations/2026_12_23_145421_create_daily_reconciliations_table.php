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
        Schema::create('daily_reconciliations', function (Blueprint $table) {
            $table->id();
            $table->date('business_date')->unique();
            $table->bigInteger('opening_cash');
            $table->unsignedBigInteger('expected_cash_in');
            $table->unsignedBigInteger('expected_cash_out');
            $table->bigInteger('expected_closing_cash');
            $table->bigInteger('actual_closing_cash');
            $table->bigInteger('cash_difference');
            $table->unsignedBigInteger('bank_in');
            $table->unsignedBigInteger('bank_out');
            $table->string('status')->index();
            $table->string('notes')->nullable();
            $table->foreignId('closed_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('closed_at');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('daily_reconciliations');
    }
};
