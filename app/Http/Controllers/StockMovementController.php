<?php

namespace App\Http\Controllers;

use App\Actions\Stock\RecordStockMovementAction;
use App\Enums\StockMovementType;
use App\Http\Requests\Stock\StoreStockMovementRequest;
use App\Models\Product;
use App\Models\ProductUnit;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class StockMovementController extends Controller
{
    /**
     * Display the stock movement ledger and input options.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', StockMovement::class);

        $movements = StockMovement::query()
            ->with([
                'product:id,sku,name,base_unit_id',
                'product.baseUnit:id,name,code',
                'supplier:id,name',
                'createdBy:id,name',
            ])
            ->latest('occurred_at')
            ->latest('id')
            ->limit(150)
            ->get();

        $products = Product::query()
            ->active()
            ->with([
                'baseUnit:id,name,code',
                'productUnits' => fn ($query) => $query->active()->orderBy('conversion_factor'),
                'productUnits.unit:id,name,code',
            ])
            ->orderBy('name')
            ->get(['id', 'sku', 'name', 'base_unit_id', 'base_cost_price', 'stock']);

        return Inertia::render('stock-movements/index', [
            'movements' => $movements,
            'products' => $products,
            'suppliers' => Supplier::query()->active()->orderBy('name')->get(['id', 'name']),
            'types' => array_map(
                fn (StockMovementType $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ],
                StockMovementType::manualTypes(),
            ),
        ]);
    }

    /**
     * Store a manual stock movement in the ledger.
     */
    public function store(StoreStockMovementRequest $request, RecordStockMovementAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var array{
         *     product_id: int,
         *     product_unit_id?: int|null,
         *     type: string,
         *     quantity: int,
         *     base_unit_cost?: int|null,
         *     supplier_id?: int|null,
         *     notes?: string|null,
         *     occurred_at?: string|null,
         * } $validated */
        $validated = $request->validated();

        $product = Product::query()->findOrFail($validated['product_id']);
        $productUnit = isset($validated['product_unit_id'])
            ? ProductUnit::query()->find($validated['product_unit_id'])
            : null;
        $occurredAt = isset($validated['occurred_at'])
            ? Carbon::parse($validated['occurred_at'])
            : null;

        $action->execute(
            product: $product,
            type: StockMovementType::from($validated['type']),
            inputQuantity: $validated['quantity'],
            productUnit: $productUnit,
            actor: $user,
            baseUnitCost: $validated['base_unit_cost'] ?? null,
            supplierId: $validated['supplier_id'] ?? null,
            notes: $validated['notes'] ?? null,
            occurredAt: $occurredAt,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Mutasi stok berhasil dicatat.',
        ]);

        return to_route('stock-movements.index');
    }
}
