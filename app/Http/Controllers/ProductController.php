<?php

namespace App\Http\Controllers;

use App\Actions\Products\SaveProductWithUnitsAction;
use App\Http\Requests\Products\StoreProductRequest;
use App\Http\Requests\Products\UpdateProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * @phpstan-import-type SaveProductInput from SaveProductWithUnitsAction
 */
class ProductController extends Controller
{
    /**
     * Display a listing of products with their multi-unit pricing.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Product::class);

        $products = Product::query()
            ->with([
                'category:id,name',
                'baseUnit:id,name,code',
                'productUnits' => fn ($query) => $query->orderBy('conversion_factor'),
                'productUnits.unit:id,name,code',
            ])
            ->orderBy('name')
            ->get();

        return Inertia::render('products/index', [
            'products' => $products,
        ]);
    }

    /**
     * Show the form for creating a new product.
     */
    public function create(): Response
    {
        Gate::authorize('create', Product::class);

        return Inertia::render('products/create', [
            'categories' => Category::query()->active()->orderBy('name')->get(['id', 'name']),
            'units' => Unit::query()->active()->orderBy('name')->get(['id', 'name', 'code', 'default_conversion_factor']),
        ]);
    }

    /**
     * Store a newly created product with multi-unit pricing.
     */
    public function store(StoreProductRequest $request, SaveProductWithUnitsAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var SaveProductInput $validated */
        $validated = $request->validated();

        $action->create($validated, $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Barang berhasil ditambahkan.',
        ]);

        return to_route('products.index');
    }

    /**
     * Show the form for editing an existing product.
     */
    public function edit(Product $product): Response
    {
        Gate::authorize('update', $product);

        $product->load([
            'category:id,name',
            'baseUnit:id,name,code',
            'productUnits' => fn ($query) => $query->orderBy('conversion_factor'),
            'productUnits.unit:id,name,code',
        ]);

        return Inertia::render('products/edit', [
            'product' => $product,
            'categories' => Category::query()->active()->orderBy('name')->get(['id', 'name']),
            'units' => Unit::query()->active()->orderBy('name')->get(['id', 'name', 'code', 'default_conversion_factor']),
        ]);
    }

    /**
     * Update the specified product and record any price changes.
     */
    public function update(UpdateProductRequest $request, Product $product, SaveProductWithUnitsAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var SaveProductInput $validated */
        $validated = $request->validated();

        $action->update($product, $validated, $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data barang dan harga berhasil diperbarui.',
        ]);

        return to_route('products.index');
    }

    /**
     * Remove the specified product if it has no stock movement history.
     */
    public function destroy(Product $product): RedirectResponse
    {
        Gate::authorize('delete', $product);

        if ($product->stockMovements()->exists()) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Barang yang sudah memiliki riwayat mutasi stok tidak dapat dihapus. Nonaktifkan barang sebagai gantinya.',
            ]);

            return to_route('products.index');
        }

        $product->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Barang berhasil dihapus.',
        ]);

        return to_route('products.index');
    }
}
