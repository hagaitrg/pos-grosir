<?php

namespace App\Actions\Sales;

use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\CashTransactionStatus;
use App\Enums\StockMovementType;
use App\Enums\TransactionStatus;
use App\Models\CashTransaction;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VoidSaleAction
{
    public function __construct(
        private readonly RecordStockMovementAction $recordStockMovement,
        private readonly DailyReconciliationService $reconciliationService,
    ) {}

    /**
     * Void a completed sale, restore base-unit stock via ledger reversal, and void linked cash entries.
     *
     * @throws ValidationException
     */
    public function execute(Sale $sale, string $reason, User $actor): Sale
    {
        $trimmedReason = trim($reason);

        if ($trimmedReason === '') {
            throw ValidationException::withMessages([
                'void_reason' => 'Alasan pembatalan (void) wajib diisi.',
            ]);
        }

        return DB::transaction(function () use ($sale, $trimmedReason, $actor): Sale {
            $lockedSale = Sale::query()
                ->with('items')
                ->whereKey($sale->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedSale->status === TransactionStatus::Voided) {
                throw ValidationException::withMessages([
                    'void_reason' => 'Transaksi penjualan ini sudah pernah dibatalkan (void).',
                ]);
            }

            $this->reconciliationService->assertDateOpenForActor($lockedSale->sold_at, $actor, 'void_reason');

            $voidedAt = now()->toImmutable();

            $lockedSale->status = TransactionStatus::Voided;
            $lockedSale->voided_at = $voidedAt;
            $lockedSale->voided_by = $actor->id;
            $lockedSale->void_reason = $trimmedReason;
            $lockedSale->save();

            $productIds = $lockedSale->items
                ->pluck('product_id')
                ->unique()
                ->sort()
                ->values()
                ->all();

            $lockedProducts = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($lockedSale->items as $item) {
                $product = $lockedProducts->get($item->product_id);

                if (! $product instanceof Product) {
                    continue;
                }

                $this->recordStockMovement->execute(
                    product: $product,
                    type: StockMovementType::VoidReversal,
                    inputQuantity: $item->base_quantity,
                    productUnit: null,
                    actor: $actor,
                    baseUnitCost: $item->base_unit_cost_snapshot,
                    reference: $lockedSale,
                    notes: "Void penjualan {$lockedSale->invoice_number} ({$item->quantity} {$item->unit_name_snapshot}): {$trimmedReason}",
                    occurredAt: $voidedAt,
                );
            }

            $linkedCashTransactions = CashTransaction::query()
                ->where('reference_type', $lockedSale->getMorphClass())
                ->where('reference_id', $lockedSale->id)
                ->where('status', CashTransactionStatus::Posted)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            foreach ($linkedCashTransactions as $cashTransaction) {
                $cashTransaction->status = CashTransactionStatus::Voided;
                $cashTransaction->voided_at = $voidedAt;
                $cashTransaction->voided_by = $actor->id;
                $cashTransaction->void_reason = "Void penjualan {$lockedSale->invoice_number}: {$trimmedReason}";
                $cashTransaction->save();
            }

            return $lockedSale->fresh(['items', 'createdBy', 'voidedBy', 'cashTransactions']) ?? $lockedSale;
        });
    }
}
