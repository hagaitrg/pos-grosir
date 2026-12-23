<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Http\Requests\Master\StoreUnitRequest;
use App\Http\Requests\Master\UpdateUnitRequest;
use App\Models\Unit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UnitController extends Controller
{
    /**
     * Display a listing of units.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Unit::class);

        $units = Unit::query()
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'default_conversion_factor', 'is_active', 'created_at']);

        return Inertia::render('master/units/index', [
            'units' => $units,
        ]);
    }

    /**
     * Store a newly created unit.
     */
    public function store(StoreUnitRequest $request): RedirectResponse
    {
        Unit::query()->create($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Satuan grosir berhasil ditambahkan.',
        ]);

        return to_route('master.units.index');
    }

    /**
     * Update the specified unit.
     */
    public function update(UpdateUnitRequest $request, Unit $unit): RedirectResponse
    {
        $unit->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Satuan grosir berhasil diperbarui.',
        ]);

        return to_route('master.units.index');
    }

    /**
     * Remove the specified unit.
     */
    public function destroy(Unit $unit): RedirectResponse
    {
        Gate::authorize('delete', $unit);

        $unit->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Satuan grosir berhasil dihapus.',
        ]);

        return to_route('master.units.index');
    }
}
