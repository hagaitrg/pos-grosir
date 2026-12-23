<?php

namespace App\Http\Controllers;

use App\Actions\Cash\VoidCashTransactionAction;
use App\Http\Requests\Cash\VoidCashTransactionRequest;
use App\Models\CashTransaction;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class VoidCashTransactionController extends Controller
{
    /**
     * Void the specified manual cash transaction.
     */
    public function __invoke(
        VoidCashTransactionRequest $request,
        CashTransaction $cashTransaction,
        VoidCashTransactionAction $action,
    ): RedirectResponse {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(403);
        }

        /** @var array{void_reason: string} $validated */
        $validated = $request->validated();

        $voided = $action->execute($cashTransaction, $validated['void_reason'], $user);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Transaksi kas {$voided->code} berhasil dibatalkan (void).",
        ]);

        return to_route('cash-transactions.index');
    }
}
