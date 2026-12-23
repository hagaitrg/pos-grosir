<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\Master\StoreSupplierRequest;
use App\Http\Requests\Master\UpdateSupplierRequest;
use App\Models\Supplier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SupplierController extends Controller
{
    /**
     * Display a listing of suppliers.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Supplier::class);

        $suppliers = Supplier::query()
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'address', 'notes', 'is_active', 'created_at']);

        return Inertia::render('master/suppliers/index', [
            'suppliers' => $suppliers,
        ]);
    }

    /**
     * Store a newly created supplier.
     */
    public function store(StoreSupplierRequest $request): RedirectResponse
    {
        Supplier::query()->create($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Supplier berhasil ditambahkan.',
        ]);

        return to_route('master.suppliers.index');
    }

    /**
     * Update the specified supplier.
     */
    public function update(UpdateSupplierRequest $request, Supplier $supplier): RedirectResponse
    {
        $supplier->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data supplier berhasil diperbarui.',
        ]);

        return to_route('master.suppliers.index');
    }

    /**
     * Remove the specified supplier.
     */
    public function destroy(Supplier $supplier): RedirectResponse
    {
        Gate::authorize('delete', $supplier);

        $supplier->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Supplier berhasil dihapus.',
        ]);

        return to_route('master.suppliers.index');
    }
}
