<?php

namespace App\Http\Controllers;

use App\Actions\Sales\VoidSaleAction;
use App\Http\Requests\Sales\VoidSaleRequest;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class VoidSaleController extends Controller
{
    /**
     * Void the specified sale and reverse its stock and cash ledger records.
     */
    public function __invoke(VoidSaleRequest $request, Sale $sale, VoidSaleAction $action): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var array{void_reason: string} $validated */
        $validated = $request->validated();

        $voidedSale = $action->execute($sale, $validated['void_reason'], $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Penjualan {$voidedSale->invoice_number} berhasil dibatalkan (void). Stok dan kas telah dikembalikan.",
        ]);

        return to_route('sales.show', $voidedSale);
    }
}
