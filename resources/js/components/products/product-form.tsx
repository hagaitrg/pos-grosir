import { Link, useForm } from '@inertiajs/react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { index, store, update } from '@/routes/products';

export type CategoryOption = {
    id: number;
    name: string;
};

export type UnitOption = {
    id: number;
    name: string;
    code: string;
    default_conversion_factor: number | null;
};

export type EditableProductUnit = {
    id: number;
    unit_id: number;
    conversion_factor: number;
    selling_price: number;
    is_base: boolean;
    is_default_sale: boolean;
    is_active: boolean;
    unit?: {
        id: number;
        name: string;
        code: string;
    } | null;
};

export type EditableProduct = {
    id: number;
    sku: string;
    name: string;
    category_id: number;
    base_unit_id: number;
    base_cost_price: number;
    stock: number;
    min_stock: number;
    is_active: boolean;
    product_units: EditableProductUnit[];
};

type UnitFormRow = {
    unit_id: string;
    conversion_factor: string;
    selling_price: string;
    is_default_sale: boolean;
    is_active: boolean;
};

type Props = {
    mode: 'create' | 'edit';
    categories: CategoryOption[];
    units: UnitOption[];
    product?: EditableProduct;
};

function parsePositiveInt(raw: string): number {
    const parsed = Number.parseInt(raw, 10);

    return Number.isNaN(parsed) ? 0 : parsed;
}

export function ProductForm({ mode, categories, units, product }: Props) {
    const defaultCategoryId = categories[0]?.id ? String(categories[0].id) : '';
    const defaultPcsUnit =
        units.find((u) => u.code === 'PCS') ??
        units.find((u) => u.default_conversion_factor === 1) ??
        units[0];
    const defaultBaseUnitId = defaultPcsUnit ? String(defaultPcsUnit.id) : '';

    const initialUnits: UnitFormRow[] =
        mode === 'edit' && product && product.product_units.length > 0
            ? product.product_units.map((pu) => ({
                  unit_id: String(pu.unit_id),
                  conversion_factor: String(pu.conversion_factor),
                  selling_price: String(pu.selling_price),
                  is_default_sale: pu.is_default_sale,
                  is_active: pu.is_active,
              }))
            : defaultBaseUnitId
              ? [
                    {
                        unit_id: defaultBaseUnitId,
                        conversion_factor: '1',
                        selling_price: '',
                        is_default_sale: true,
                        is_active: true,
                    },
                ]
              : [];

    const form = useForm({
        sku: product?.sku ?? '',
        name: product?.name ?? '',
        category_id: product ? String(product.category_id) : defaultCategoryId,
        base_unit_id: product
            ? String(product.base_unit_id)
            : defaultBaseUnitId,
        base_cost_price: product ? String(product.base_cost_price) : '',
        min_stock: product ? String(product.min_stock) : '5',
        initial_stock: '0',
        is_active: product?.is_active ?? true,
        price_change_reason: '',
        units: initialUnits,
    });

    const { data, setData, processing, errors, transform } = form;
    const errorBag = errors as Record<string, string | undefined>;
    const costPriceValue = parsePositiveInt(data.base_cost_price);

    function handleBaseUnitChange(nextBaseUnitId: string): void {
        const previousBaseUnitId = data.base_unit_id;
        let updatedUnits = [...data.units];
        const existingTargetIndex = updatedUnits.findIndex(
            (row) => row.unit_id === nextBaseUnitId,
        );
        const previousBaseIndex = updatedUnits.findIndex(
            (row) => row.unit_id === previousBaseUnitId,
        );

        if (existingTargetIndex >= 0) {
            updatedUnits[existingTargetIndex] = {
                ...updatedUnits[existingTargetIndex],
                conversion_factor: '1',
                is_active: true,
            };
        } else if (previousBaseIndex >= 0) {
            updatedUnits[previousBaseIndex] = {
                ...updatedUnits[previousBaseIndex],
                unit_id: nextBaseUnitId,
                conversion_factor: '1',
                is_active: true,
            };
        } else {
            updatedUnits = [
                {
                    unit_id: nextBaseUnitId,
                    conversion_factor: '1',
                    selling_price: '',
                    is_default_sale: updatedUnits.every(
                        (u) => !u.is_default_sale,
                    ),
                    is_active: true,
                },
                ...updatedUnits,
            ];
        }

        setData((current) => ({
            ...current,
            base_unit_id: nextBaseUnitId,
            units: updatedUnits,
        }));
    }

    function updateUnitRow(
        rowIndex: number,
        patch: Partial<UnitFormRow>,
    ): void {
        setData(
            'units',
            data.units.map((row, index) => {
                if (patch.is_default_sale === true) {
                    return {
                        ...row,
                        ...(index === rowIndex ? patch : {}),
                        is_default_sale: index === rowIndex,
                    };
                }

                return index === rowIndex ? { ...row, ...patch } : row;
            }),
        );
    }

    function handleUnitSelect(rowIndex: number, unitId: string): void {
        const masterUnit = units.find((u) => String(u.id) === unitId);
        const nextFactor =
            masterUnit?.default_conversion_factor !== null &&
            masterUnit?.default_conversion_factor !== undefined
                ? String(masterUnit.default_conversion_factor)
                : '';

        updateUnitRow(rowIndex, {
            unit_id: unitId,
            conversion_factor:
                unitId === data.base_unit_id
                    ? '1'
                    : nextFactor || data.units[rowIndex].conversion_factor,
        });
    }

    function addUnitRow(): void {
        const usedIds = new Set(data.units.map((row) => row.unit_id));
        const nextUnit = units.find((u) => !usedIds.has(String(u.id)));

        if (!nextUnit) {
            return;
        }

        setData('units', [
            ...data.units,
            {
                unit_id: String(nextUnit.id),
                conversion_factor:
                    nextUnit.default_conversion_factor !== null
                        ? String(nextUnit.default_conversion_factor)
                        : '',
                selling_price: '',
                is_default_sale: false,
                is_active: true,
            },
        ]);
    }

    function removeUnitRow(rowIndex: number): void {
        const removed = data.units[rowIndex];
        const remaining = data.units.filter((_, index) => index !== rowIndex);

        if (removed?.is_default_sale && remaining.length > 0) {
            const baseIdx = remaining.findIndex(
                (r) => r.unit_id === data.base_unit_id,
            );
            const fallbackIdx = baseIdx >= 0 ? baseIdx : 0;
            remaining[fallbackIdx] = {
                ...remaining[fallbackIdx],
                is_default_sale: true,
            };
        }

        setData('units', remaining);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        transform((current) => ({
            sku: current.sku.trim().toUpperCase(),
            name: current.name.trim(),
            category_id: parsePositiveInt(current.category_id),
            base_unit_id: parsePositiveInt(current.base_unit_id),
            base_cost_price: parsePositiveInt(current.base_cost_price),
            min_stock: parsePositiveInt(current.min_stock),
            ...(mode === 'create'
                ? { initial_stock: parsePositiveInt(current.initial_stock) }
                : {}),
            is_active: current.is_active,
            price_change_reason: current.price_change_reason.trim() || null,
            units: current.units.map((row) => ({
                unit_id: parsePositiveInt(row.unit_id),
                conversion_factor:
                    row.unit_id === current.base_unit_id
                        ? 1
                        : parsePositiveInt(row.conversion_factor),
                selling_price: parsePositiveInt(row.selling_price),
                is_default_sale: row.is_default_sale,
                is_active:
                    row.unit_id === current.base_unit_id ? true : row.is_active,
            })),
        }));

        if (mode === 'edit' && product) {
            form.put(update.url(product.id), { preserveScroll: true });

            return;
        }

        form.post(store.url(), { preserveScroll: true });
    }

    const canAddMoreUnits = data.units.length < units.length;
    const baseUnitName =
        units.find((u) => String(u.id) === data.base_unit_id)?.name ??
        'satuan dasar';

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            <Card className="border-border/80 shadow-xs">
                <CardHeader>
                    <CardTitle className="text-base">
                        Informasi Barang &amp; HPP Dasar
                    </CardTitle>
                    <CardDescription>
                        Seluruh stok disimpan dalam satuan dasar terkecil agar
                        perhitungan konversi grosir tetap bulat tanpa desimal.
                    </CardDescription>
                </CardHeader>

                <CardContent className="grid gap-5 md:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="product-sku">SKU Barang</Label>
                        <Input
                            id="product-sku"
                            value={data.sku}
                            onChange={(e) =>
                                setData('sku', e.target.value.toUpperCase())
                            }
                            placeholder="Contoh: IND-GRG-01"
                            className="font-mono uppercase"
                            required
                        />
                        <InputError message={errors.sku} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="product-name">Nama Barang</Label>
                        <Input
                            id="product-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="Contoh: Indomie Goreng Original"
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="product-category">Kategori</Label>
                        <Select
                            value={data.category_id}
                            onValueChange={(value) =>
                                setData('category_id', value)
                            }
                        >
                            <SelectTrigger
                                id="product-category"
                                className="w-full"
                            >
                                <SelectValue placeholder="Pilih kategori barang" />
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map((category) => (
                                    <SelectItem
                                        key={category.id}
                                        value={String(category.id)}
                                    >
                                        {category.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.category_id} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="product-base-unit">
                            Satuan Dasar (Penyimpan Stok)
                        </Label>
                        <Select
                            value={data.base_unit_id}
                            onValueChange={handleBaseUnitChange}
                        >
                            <SelectTrigger
                                id="product-base-unit"
                                className="w-full"
                            >
                                <SelectValue placeholder="Pilih satuan dasar" />
                            </SelectTrigger>
                            <SelectContent>
                                {units.map((unit) => (
                                    <SelectItem
                                        key={unit.id}
                                        value={String(unit.id)}
                                    >
                                        {unit.name} ({unit.code})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.base_unit_id} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <Label htmlFor="product-cost">
                            HPP / Harga Beli per {baseUnitName} (Rp)
                        </Label>
                        <Input
                            id="product-cost"
                            type="number"
                            min={0}
                            step={1}
                            value={data.base_cost_price}
                            onChange={(e) =>
                                setData('base_cost_price', e.target.value)
                            }
                            placeholder="Contoh: 2800"
                            className="tabular-nums"
                            required
                        />
                        {data.base_cost_price !== '' && (
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Tersimpan sebagai:{' '}
                                <span className="font-medium text-foreground">
                                    {formatRupiah(costPriceValue)}
                                </span>{' '}
                                / {baseUnitName}
                            </p>
                        )}
                        <InputError message={errors.base_cost_price} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="product-min-stock">
                                Batas Stok Minimum ({baseUnitName})
                            </Label>
                            <Input
                                id="product-min-stock"
                                type="number"
                                min={0}
                                step={1}
                                value={data.min_stock}
                                onChange={(e) =>
                                    setData('min_stock', e.target.value)
                                }
                                className="tabular-nums"
                            />
                            <InputError message={errors.min_stock} />
                        </div>

                        {mode === 'create' ? (
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="product-initial-stock">
                                    Stok Awal ({baseUnitName})
                                </Label>
                                <Input
                                    id="product-initial-stock"
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={data.initial_stock}
                                    onChange={(e) =>
                                        setData('initial_stock', e.target.value)
                                    }
                                    className="tabular-nums"
                                />
                                <InputError message={errors.initial_stock} />
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2">
                                <Label>Stok Saat Ini</Label>
                                <div className="flex h-9 items-center rounded-md border border-border/70 bg-muted/40 px-3 text-sm font-medium text-foreground tabular-nums">
                                    {product?.stock ?? 0} {baseUnitName}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Ubah stok lewat menu Mutasi Stok.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-2 md:col-span-2">
                        <Label htmlFor="product-price-reason">
                            Catatan / Alasan Harga{' '}
                            <span className="font-normal text-muted-foreground">
                                (opsional — tersimpan di riwayat perubahan
                                harga)
                            </span>
                        </Label>
                        <Input
                            id="product-price-reason"
                            value={data.price_change_reason}
                            onChange={(e) =>
                                setData('price_change_reason', e.target.value)
                            }
                            placeholder={
                                mode === 'create'
                                    ? 'Contoh: Harga awal pembukaan barang'
                                    : 'Contoh: Kenaikan harga dari pabrik'
                            }
                        />
                        <InputError message={errors.price_change_reason} />
                    </div>

                    <div className="flex items-center gap-2 md:col-span-2">
                        <Checkbox
                            id="product-active"
                            checked={data.is_active}
                            onCheckedChange={(checked) =>
                                setData('is_active', checked === true)
                            }
                        />
                        <Label
                            htmlFor="product-active"
                            className="cursor-pointer font-normal"
                        >
                            Barang aktif (tampil untuk mutasi stok dan
                            penjualan)
                        </Label>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-border/80 shadow-xs">
                <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex flex-col gap-1">
                            <CardTitle className="text-base">
                                Harga Jual Multi-Satuan Grosir
                            </CardTitle>
                            <CardDescription>
                                Tambahkan satuan seperti 1/2 Lusin (isi 6),
                                Lusin (isi 12), atau Dus dengan harga grosir
                                masing-masing.
                            </CardDescription>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addUnitRow}
                            disabled={!canAddMoreUnits}
                        >
                            <Plus className="size-4" />
                            Tambah Satuan
                        </Button>
                    </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-3">
                    <InputError message={errorBag.units} />

                    {data.units.map((row, rowIndex) => {
                        const isBaseRow = row.unit_id === data.base_unit_id;
                        const factorValue = isBaseRow
                            ? 1
                            : parsePositiveInt(row.conversion_factor);
                        const sellingPriceValue = parsePositiveInt(
                            row.selling_price,
                        );
                        const estimatedCost = costPriceValue * factorValue;
                        const estimatedMargin =
                            sellingPriceValue - estimatedCost;

                        return (
                            <div
                                key={`${row.unit_id}-${rowIndex}`}
                                className={cn(
                                    'grid gap-3 rounded-xl border p-4 md:grid-cols-12 md:items-start',
                                    isBaseRow
                                        ? 'border-pastel-sky-border bg-pastel-sky/25'
                                        : 'border-border/80 bg-card',
                                )}
                            >
                                <div className="flex flex-col gap-1.5 md:col-span-3">
                                    <Label className="text-xs text-muted-foreground">
                                        Satuan
                                    </Label>
                                    {isBaseRow ? (
                                        <div className="flex h-9 items-center justify-between gap-2 rounded-md border border-pastel-sky-border bg-background px-3 text-sm font-medium">
                                            <span className="truncate">
                                                {units.find(
                                                    (u) =>
                                                        String(u.id) ===
                                                        row.unit_id,
                                                )?.name ?? baseUnitName}
                                            </span>
                                            <Badge
                                                variant="sky"
                                                className="shrink-0"
                                            >
                                                <Lock className="size-3" />
                                                Dasar
                                            </Badge>
                                        </div>
                                    ) : (
                                        <Select
                                            value={row.unit_id}
                                            onValueChange={(value) =>
                                                handleUnitSelect(
                                                    rowIndex,
                                                    value,
                                                )
                                            }
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Pilih satuan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {units.map((unit) => {
                                                    const usedElsewhere =
                                                        data.units.some(
                                                            (other, idx) =>
                                                                idx !==
                                                                    rowIndex &&
                                                                other.unit_id ===
                                                                    String(
                                                                        unit.id,
                                                                    ),
                                                        );

                                                    return (
                                                        <SelectItem
                                                            key={unit.id}
                                                            value={String(
                                                                unit.id,
                                                            )}
                                                            disabled={
                                                                usedElsewhere
                                                            }
                                                        >
                                                            {unit.name} (
                                                            {unit.code})
                                                        </SelectItem>
                                                    );
                                                })}
                                            </SelectContent>
                                        </Select>
                                    )}
                                    <InputError
                                        message={
                                            errorBag[
                                                `units.${rowIndex}.unit_id`
                                            ]
                                        }
                                    />
                                </div>

                                <div className="flex flex-col gap-1.5 md:col-span-2">
                                    <Label className="text-xs text-muted-foreground">
                                        Isi ({baseUnitName})
                                    </Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        step={1}
                                        disabled={isBaseRow}
                                        value={
                                            isBaseRow
                                                ? '1'
                                                : row.conversion_factor
                                        }
                                        onChange={(e) =>
                                            updateUnitRow(rowIndex, {
                                                conversion_factor:
                                                    e.target.value,
                                            })
                                        }
                                        placeholder="mis. 6 / 12 / 24"
                                        className="tabular-nums"
                                        required
                                    />
                                    <InputError
                                        message={
                                            errorBag[
                                                `units.${rowIndex}.conversion_factor`
                                            ]
                                        }
                                    />
                                </div>

                                <div className="flex flex-col gap-1.5 md:col-span-3">
                                    <Label className="text-xs text-muted-foreground">
                                        Harga Jual (Rp)
                                    </Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        step={1}
                                        value={row.selling_price}
                                        onChange={(e) =>
                                            updateUnitRow(rowIndex, {
                                                selling_price: e.target.value,
                                            })
                                        }
                                        placeholder="Contoh: 20000"
                                        className="tabular-nums"
                                        required
                                    />
                                    <InputError
                                        message={
                                            errorBag[
                                                `units.${rowIndex}.selling_price`
                                            ]
                                        }
                                    />
                                </div>

                                <div className="flex flex-col gap-1.5 md:col-span-2">
                                    <Label className="text-xs text-muted-foreground">
                                        Est. Margin
                                    </Label>
                                    <div className="flex h-9 items-center">
                                        {row.selling_price !== '' &&
                                        factorValue > 0 ? (
                                            <Badge
                                                variant={
                                                    estimatedMargin >= 0
                                                        ? 'mint'
                                                        : 'rose'
                                                }
                                                className="tabular-nums"
                                            >
                                                {estimatedMargin > 0 ? '+' : ''}
                                                {formatRupiah(estimatedMargin)}
                                            </Badge>
                                        ) : (
                                            <span className="text-xs text-muted-foreground">
                                                -
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 md:col-span-2 md:mt-6 md:justify-end">
                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                                        <Checkbox
                                            checked={row.is_default_sale}
                                            onCheckedChange={(checked) => {
                                                if (checked === true) {
                                                    updateUnitRow(rowIndex, {
                                                        is_default_sale: true,
                                                    });
                                                }
                                            }}
                                        />
                                        <span>Utama</span>
                                    </label>

                                    {!isBaseRow && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            className="size-8 hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                            onClick={() =>
                                                removeUnitRow(rowIndex)
                                            }
                                        >
                                            <Trash2 className="size-3.5" />
                                            <span className="sr-only">
                                                Hapus satuan
                                            </span>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </CardContent>

                <CardFooter className="flex justify-end gap-3 border-t border-border/70 pt-5">
                    <Button variant="outline" asChild>
                        <Link href={index()}>Batal</Link>
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {processing && <Spinner />}
                        {mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Barang'}
                    </Button>
                </CardFooter>
            </Card>
        </form>
    );
}
