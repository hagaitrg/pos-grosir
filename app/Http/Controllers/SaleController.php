<?php

namespace App\Http\Controllers;

use App\Actions\Sales\CreateSaleAction;
use App\Enums\PaymentMethod;
use App\Enums\TransactionStatus;
use App\Http\Requests\Sales\StoreSaleRequest;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * @phpstan-import-type CreateSaleInput from CreateSaleAction
 */
class SaleController extends Controller
{
    /**
     * Display a listing of wholesale sales and summary counters.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Sale::class);

        $sales = Sale::query()
            ->with([
                'createdBy:id,name',
                'voidedBy:id,name',
            ])
            ->withCount('items')
            ->latest('sold_at')
            ->latest('id')
            ->limit(150)
            ->get();

        $completedCount = Sale::query()->where('status', TransactionStatus::Completed)->count();
        $completedTotal = (int) Sale::query()->where('status', TransactionStatus::Completed)->sum('total');
        $voidedCount = Sale::query()->where('status', TransactionStatus::Voided)->count();

        return Inertia::render('sales/index', [
            'sales' => $sales,
            'summary' => [
                'completed_count' => $completedCount,
                'completed_total' => $completedTotal,
                'voided_count' => $voidedCount,
            ],
        ]);
    }

    /**
     * Show the form for recording a new sale.
     */
    public function create(): Response
    {
        Gate::authorize('create', Sale::class);

        $products = Product::query()
            ->active()
            ->whereHas('productUnits', fn ($query) => $query->active())
            ->with([
                'baseUnit:id,name,code',
                'productUnits' => fn ($query) => $query->active()->orderBy('conversion_factor'),
                'productUnits.unit:id,name,code',
            ])
            ->orderBy('name')
            ->get(['id', 'sku', 'name', 'base_unit_id', 'base_cost_price', 'stock']);

        return Inertia::render('sales/create', [
            'products' => $products,
            'paymentMethods' => array_map(
                fn (PaymentMethod $method): array => [
                    'value' => $method->value,
                    'label' => $method->label(),
                ],
                PaymentMethod::cases(),
            ),
        ]);
    }

    /**
     * Store a newly recorded wholesale sale atomically.
     */
    public function store(StoreSaleRequest $request, CreateSaleAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var CreateSaleInput $validated */
        $validated = $request->validated();

        $sale = $action->execute($validated, $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Penjualan {$sale->invoice_number} berhasil dicatat.",
        ]);

        return to_route('sales.show', $sale);
    }

    /**
     * Display the invoice detail, snapshot items, and linked cash ledger entry.
     */
    public function show(Sale $sale): Response
    {
        Gate::authorize('view', $sale);

        $sale->load([
            'items',
            'createdBy:id,name',
            'voidedBy:id,name',
            'cashTransactions.cashCategory:id,name',
            'stockMovements' => fn ($query) => $query->latest('occurred_at')->latest('id'),
            'stockMovements.product:id,sku,name',
        ]);

        return Inertia::render('sales/show', [
            'sale' => $sale,
        ]);
    }
}
