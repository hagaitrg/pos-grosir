<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ProductPriceHistoryController extends Controller
{
    /**
     * Display the price change history for the given product.
     */
    public function index(Product $product): Response
    {
        Gate::authorize('view', $product);

        $product->load(['category:id,name', 'baseUnit:id,name,code']);

        $histories = $product->priceHistories()
            ->with('changedBy:id,name')
            ->latest('created_at')
            ->latest('id')
            ->get();

        return Inertia::render('products/price-histories', [
            'product' => $product,
            'histories' => $histories,
        ]);
    }
}
