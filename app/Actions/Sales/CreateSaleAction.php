<?php

namespace App\Actions\Sales;

use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\CashFlowType;
use App\Enums\CashTransactionStatus;
use App\Enums\PaymentMethod;
use App\Enums\StockMovementType;
use App\Enums\TransactionStatus;
use App\Models\CashCategory;
use App\Models\CashTransaction;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\Sale;
use App\Models\Unit;
use App\Models\User;
use App\Services\DailyReconciliationService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * @phpstan-type CreateSaleItemInput array{
 *     product_id: int,
 *     product_unit_id: int,
 *     quantity: int,
 * }
 * @phpstan-type CreateSaleInput array{
 *     customer_name?: string|null,
 *     payment_method: string,
 *     discount?: int|null,
 *     notes?: string|null,
 *     sold_at?: string|null,
 *     items: list<CreateSaleItemInput>,
 * }
 */
class CreateSaleAction
{
    public function __construct(
        private readonly RecordStockMovementAction $recordStockMovement,
        private readonly DailyReconciliationService $reconciliationService,
    ) {}

    /**
     * Record a wholesale sale atomically with stock deduction and cash inflow ledger entry.
     *
     * @param  CreateSaleInput  $data
     *
     * @throws ValidationException
     */
    public function execute(array $data, User $actor): Sale
    {
        if ($data['items'] === []) {
            throw ValidationException::withMessages([
                'items' => 'Minimal pilih 1 barang untuk mencatat penjualan.',
            ]);
        }

        $paymentMethod = PaymentMethod::from($data['payment_method']);
        $soldAt = isset($data['sold_at']) && $data['sold_at'] !== ''
            ? CarbonImmutable::parse($data['sold_at'])
            : now()->toImmutable();
        $this->reconciliationService->assertDateOpenForActor($soldAt, $actor, 'sold_at');
        $discount = (int) ($data['discount'] ?? 0);

        if ($discount < 0) {
            throw ValidationException::withMessages([
                'discount' => 'Diskon tidak boleh bernilai negatif.',
            ]);
        }

        return DB::transaction(function () use ($data, $actor, $paymentMethod, $soldAt, $discount): Sale {
            $productIds = array_values(array_unique(array_column($data['items'], 'product_id')));
            sort($productIds);

            $unitIds = array_values(array_unique(array_column($data['items'], 'product_unit_id')));
            sort($unitIds);

            $lockedProducts = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lockedUnits = ProductUnit::query()
                ->with('unit:id,name')
                ->whereIn('id', $unitIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            /** @var array<int, int> $requiredBaseByProduct */
            $requiredBaseByProduct = [];
            /** @var array<int, int> $firstIndexByProduct */
            $firstIndexByProduct = [];
            /** @var list<array{
             *     product: Product,
             *     product_unit: ProductUnit,
             *     product_name_snapshot: string,
             *     unit_name_snapshot: string,
             *     conversion_factor_snapshot: int,
             *     quantity: int,
             *     base_quantity: int,
             *     base_unit_cost_snapshot: int,
             *     unit_price_snapshot: int,
             *     subtotal: int,
             *     total_cost: int,
             *     profit: int,
             * }> $preparedItems */
            $preparedItems = [];

            $subtotal = 0;
            $totalCost = 0;

            foreach ($data['items'] as $index => $itemInput) {
                $productId = $itemInput['product_id'];
                $productUnitId = $itemInput['product_unit_id'];
                $quantity = $itemInput['quantity'];

                if ($quantity <= 0) {
                    throw ValidationException::withMessages([
                        "items.{$index}.quantity" => 'Jumlah barang harus minimal 1.',
                    ]);
                }

                $product = $lockedProducts->get($productId);

                if (! $product instanceof Product || ! $product->is_active) {
                    throw ValidationException::withMessages([
                        "items.{$index}.product_id" => 'Barang tidak ditemukan atau sudah tidak aktif.',
                    ]);
                }

                $productUnit = $lockedUnits->get($productUnitId);

                if (
                    ! $productUnit instanceof ProductUnit
                    || $productUnit->product_id !== $product->id
                    || ! $productUnit->is_active
                ) {
                    throw ValidationException::withMessages([
                        "items.{$index}.product_unit_id" => 'Satuan tidak aktif atau tidak terdaftar untuk barang yang dipilih.',
                    ]);
                }

                $baseQuantity = $quantity * $productUnit->conversion_factor;
                $requiredBaseByProduct[$product->id] = ($requiredBaseByProduct[$product->id] ?? 0) + $baseQuantity;

                if (! isset($firstIndexByProduct[$product->id])) {
                    $firstIndexByProduct[$product->id] = $index;
                }

                $unitName = $productUnit->unit instanceof Unit
                    ? $productUnit->unit->name
                    : 'Satuan';
                $baseUnitCost = $product->base_cost_price;
                $unitPrice = $productUnit->selling_price;
                $itemSubtotal = $quantity * $unitPrice;
                $itemTotalCost = $baseQuantity * $baseUnitCost;
                $itemProfit = $itemSubtotal - $itemTotalCost;

                $subtotal += $itemSubtotal;
                $totalCost += $itemTotalCost;

                $preparedItems[] = [
                    'product' => $product,
                    'product_unit' => $productUnit,
                    'product_name_snapshot' => $product->name,
                    'unit_name_snapshot' => $unitName,
                    'conversion_factor_snapshot' => $productUnit->conversion_factor,
                    'quantity' => $quantity,
                    'base_quantity' => $baseQuantity,
                    'base_unit_cost_snapshot' => $baseUnitCost,
                    'unit_price_snapshot' => $unitPrice,
                    'subtotal' => $itemSubtotal,
                    'total_cost' => $itemTotalCost,
                    'profit' => $itemProfit,
                ];
            }

            foreach ($requiredBaseByProduct as $productId => $requiredBaseQty) {
                $product = $lockedProducts->get($productId);

                if (! $product instanceof Product) {
                    continue;
                }

                if ($product->stock < $requiredBaseQty) {
                    $errorIndex = $firstIndexByProduct[$productId];

                    throw ValidationException::withMessages([
                        "items.{$errorIndex}.quantity" => "Stok {$product->name} tidak mencukupi. Dibutuhkan {$requiredBaseQty} satuan dasar, tersedia {$product->stock}.",
                    ]);
                }
            }

            if ($discount > $subtotal) {
                throw ValidationException::withMessages([
                    'discount' => 'Diskon tidak boleh melebihi subtotal penjualan.',
                ]);
            }

            $total = $subtotal - $discount;
            $grossProfit = $total - $totalCost;
            $businessDate = $soldAt->timezone('Asia/Jakarta')->format('Ymd');
            $invoiceNumber = $this->generateInvoiceNumber($businessDate);

            $sale = Sale::query()->create([
                'invoice_number' => $invoiceNumber,
                'sold_at' => $soldAt,
                'customer_name' => $this->normalizeNullableString($data['customer_name'] ?? null),
                'payment_method' => $paymentMethod,
                'status' => TransactionStatus::Completed,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'total' => $total,
                'total_cost' => $totalCost,
                'gross_profit' => $grossProfit,
                'notes' => $this->normalizeNullableString($data['notes'] ?? null),
                'created_by' => $actor->id,
            ]);

            foreach ($preparedItems as $item) {
                $sale->items()->create([
                    'product_id' => $item['product']->id,
                    'product_unit_id' => $item['product_unit']->id,
                    'product_name_snapshot' => $item['product_name_snapshot'],
                    'unit_name_snapshot' => $item['unit_name_snapshot'],
                    'conversion_factor_snapshot' => $item['conversion_factor_snapshot'],
                    'quantity' => $item['quantity'],
                    'base_quantity' => $item['base_quantity'],
                    'base_unit_cost_snapshot' => $item['base_unit_cost_snapshot'],
                    'unit_price_snapshot' => $item['unit_price_snapshot'],
                    'subtotal' => $item['subtotal'],
                    'total_cost' => $item['total_cost'],
                    'profit' => $item['profit'],
                ]);

                $this->recordStockMovement->execute(
                    product: $item['product'],
                    type: StockMovementType::Out,
                    inputQuantity: $item['quantity'],
                    productUnit: $item['product_unit'],
                    actor: $actor,
                    baseUnitCost: $item['base_unit_cost_snapshot'],
                    reference: $sale,
                    notes: "Penjualan {$sale->invoice_number}",
                    occurredAt: $soldAt,
                );
            }

            if ($sale->total > 0) {
                $salesCashCategory = CashCategory::query()->firstOrCreate(
                    [
                        'name' => 'Penjualan',
                        'type' => CashFlowType::In,
                    ],
                    [
                        'affects_profit' => false,
                        'is_system' => true,
                        'is_active' => true,
                    ],
                );

                CashTransaction::query()->create([
                    'code' => $this->generateCashCode($businessDate),
                    'type' => CashFlowType::In,
                    'cash_category_id' => $salesCashCategory->id,
                    'payment_method' => $sale->payment_method,
                    'amount' => $sale->total,
                    'status' => CashTransactionStatus::Posted,
                    'reference_type' => $sale->getMorphClass(),
                    'reference_id' => $sale->id,
                    'description' => "Pemasukan penjualan {$sale->invoice_number}",
                    'transacted_at' => $soldAt,
                    'created_by' => $actor->id,
                ]);
            }

            return $sale->load(['items', 'cashTransactions']);
        });
    }

    /**
     * Generate the next sequential invoice number for the given WIB date.
     */
    private function generateInvoiceNumber(string $businessDate): string
    {
        $prefix = "INV-{$businessDate}-";
        $latest = Sale::query()
            ->where('invoice_number', 'like', "{$prefix}%")
            ->orderByDesc('invoice_number')
            ->lockForUpdate()
            ->value('invoice_number');

        $nextSequence = is_string($latest)
            ? ((int) substr($latest, strlen($prefix))) + 1
            : 1;

        return sprintf('%s%04d', $prefix, $nextSequence);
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

    /**
     * Trim optional text inputs and convert empty strings to null.
     */
    private function normalizeNullableString(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
