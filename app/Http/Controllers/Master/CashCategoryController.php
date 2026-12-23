<?php

namespace App\Http\Controllers\Master;

use App\Enums\CashFlowType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Master\StoreCashCategoryRequest;
use App\Http\Requests\Master\UpdateCashCategoryRequest;
use App\Models\CashCategory;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CashCategoryController extends Controller
{
    /**
     * Display a listing of cash categories.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', CashCategory::class);

        $cashCategories = CashCategory::query()
            ->orderBy('type')
            ->orderBy('name')
            ->get(['id', 'name', 'type', 'affects_profit', 'is_system', 'is_active', 'created_at']);

        return Inertia::render('master/cash-categories/index', [
            'cashCategories' => $cashCategories,
            'types' => array_map(
                fn (CashFlowType $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ],
                CashFlowType::cases(),
            ),
        ]);
    }

    /**
     * Store a newly created cash category.
     */
    public function store(StoreCashCategoryRequest $request): RedirectResponse
    {
        CashCategory::query()->create([
            ...$request->validated(),
            'is_system' => false,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori kas berhasil ditambahkan.',
        ]);

        return to_route('master.cash-categories.index');
    }

    /**
     * Update the specified cash category.
     */
    public function update(UpdateCashCategoryRequest $request, CashCategory $cashCategory): RedirectResponse
    {
        $cashCategory->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori kas berhasil diperbarui.',
        ]);

        return to_route('master.cash-categories.index');
    }

    /**
     * Remove the specified cash category.
     */
    public function destroy(CashCategory $cashCategory): RedirectResponse
    {
        Gate::authorize('delete', $cashCategory);

        $cashCategory->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori kas berhasil dihapus.',
        ]);

        return to_route('master.cash-categories.index');
    }
}
