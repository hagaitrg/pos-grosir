<?php

namespace App\Actions\Cash;

use App\Enums\CashTransactionStatus;
use App\Models\CashTransaction;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VoidCashTransactionAction
{
    public function __construct(
        private readonly DailyReconciliationService $reconciliationService,
    ) {}

    /**
     * Void a manual cash transaction while blocking direct voiding of sale-linked cash entries.
     *
     * @throws ValidationException
     */
    public function execute(CashTransaction $cashTransaction, string $reason, User $actor): CashTransaction
    {
        $trimmedReason = trim($reason);

        if ($trimmedReason === '') {
            throw ValidationException::withMessages([
                'void_reason' => 'Alasan pembatalan (void) wajib diisi.',
            ]);
        }

        return DB::transaction(function () use ($cashTransaction, $trimmedReason, $actor): CashTransaction {
            $locked = CashTransaction::query()
                ->whereKey($cashTransaction->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->isLinkedToSale()) {
                throw ValidationException::withMessages([
                    'void_reason' => 'Transaksi kas dari penjualan tidak dapat di-void langsung dari menu Kas. Batalkan melalui detail nota penjualan.',
                ]);
            }

            if ($locked->status === CashTransactionStatus::Voided) {
                throw ValidationException::withMessages([
                    'void_reason' => 'Transaksi kas ini sudah pernah dibatalkan (void).',
                ]);
            }

            $this->reconciliationService->assertDateOpenForActor($locked->transacted_at, $actor, 'void_reason');

            $locked->status = CashTransactionStatus::Voided;
            $locked->voided_at = now()->toImmutable();
            $locked->voided_by = $actor->id;
            $locked->void_reason = $trimmedReason;
            $locked->save();

            return $locked->fresh(['cashCategory', 'createdBy', 'voidedBy']) ?? $locked;
        });
    }
}
