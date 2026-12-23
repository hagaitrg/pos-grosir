<?php

namespace App\Actions\Cash;

use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type RecordCashTransactionInput array{
 *     type: string,
 *     cash_category_id: int,
 *     payment_method: string,
 *     amount: int,
 *     description: string,
 *     transacted_at?: string|null,
 * }
 */
class RecordCashTransactionAction
{
    public function __construct(
        private readonly DailyReconciliationService $reconciliationService,
    ) {}

    /**
     * Record a manual cash inflow or outflow transaction in the cash ledger.
     *
     * @param  RecordCashTransactionInput  $data
     *
     * @throws ValidationException
     */
    public function execute(array $data, User $actor): CashTransaction
    {
        $type = CashFlowType::from($data['type']);
        $paymentMethod = PaymentMethod::from($data['payment_method']);
        $amount = $data['amount'];
        $description = trim($data['description']);
        $transactedAt = isset($data['transacted_at']) && $data['transacted_at'] !== ''
            ? CarbonImmutable::parse($data['transacted_at'])
            : now()->toImmutable();

        $this->reconciliationService->assertDateOpenForActor($transactedAt, $actor, 'transacted_at');

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'Nominal transaksi kas harus lebih dari Rp 0.',
            ]);
        }

        if ($description === '') {
            throw ValidationException::withMessages([
                'description' => 'Keterangan transaksi kas wajib diisi.',
            ]);
        }

        return DB::transaction(function () use ($data, $actor, $type, $paymentMethod, $amount, $description, $transactedAt): CashTransaction {
            $category = CashCategory::query()->find($data['cash_category_id']);

            if (! $category instanceof CashCategory || ! $category->is_active) {
                throw ValidationException::withMessages([
                    'cash_category_id' => 'Kategori kas tidak ditemukan atau sudah tidak aktif.',
                ]);
            }

            if ($category->type !== $type) {
                throw ValidationException::withMessages([
                    'cash_category_id' => 'Kategori kas tidak sesuai dengan jenis arus kas yang dipilih.',
                ]);
            }

            if ($category->is_system && $category->type === CashFlowType::In && $category->name === 'Penjualan') {
                throw ValidationException::withMessages([
                    'cash_category_id' => 'Kategori Penjualan dicatat otomatis melalui menu Penjualan.',
                ]);
            }

            $businessDate = $transactedAt->timezone('Asia/Jakarta')->format('Ymd');
            $code = $this->generateCashCode($businessDate);

            $transaction = CashTransaction::query()->create([
                'code' => $code,
                'type' => $type,
                'cash_category_id' => $category->id,
                'payment_method' => $paymentMethod,
                'amount' => $amount,
                'status' => CashTransactionStatus::Posted,
                'reference_type' => null,
                'reference_id' => null,
                'description' => $description,
                'transacted_at' => $transactedAt,
                'created_by' => $actor->id,
            ]);

            return $transaction->load(['cashCategory', 'createdBy']);
        });
    }

    /**
     * Generate the next sequential cash transaction code for the given WIB date.
     */
    private function generateCashCode(string $businessDate): string
    {
        $prefix = "KAS-{$businessDate}-";
        $latest = CashTransaction::query()
            ->where('code', 'like', "{$prefix}%")
            ->orderByDesc('code')
            ->lockForUpdate()
            ->value('code');

        $nextSequence = is_string($latest)
            ? ((int) substr($latest, strlen($prefix))) + 1
            : 1;

        return sprintf('%s%04d', $prefix, $nextSequence);
    }
}
