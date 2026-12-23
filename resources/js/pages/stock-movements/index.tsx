import { Head, useForm } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowLeftRight,
    ArrowUpRight,
    Plus,
    Search,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { index, store } from '@/routes/stock-movements';

type MovementTypeValue = 'in' | 'out' | 'adjustment' | 'void_reversal';

type MovementRow = {
    id: number;
    type: MovementTypeValue;
    input_unit_name: string;
    input_quantity: number;
    conversion_factor: number;
    quantity_delta: number;
    stock_before: number;
    stock_after: number;
    base_unit_cost: number;
    notes: string | null;
    occurred_at: string;
    product?: {
        id: number;
        sku: string;
        name: string;
        base_unit?: { id: number; name: string; code: string } | null;
    } | null;
    supplier?: { id: number; name: string } | null;
    created_by?: { id: number; name: string } | null;
};

type ProductUnitOption = {
    id: number;
    unit_id: number;
    conversion_factor: number;
    is_base: boolean;
    unit?: { id: number; name: string; code: string } | null;
};

type ProductOption = {
    id: number;
    sku: string;
    name: string;
    base_cost_price: number;
    stock: number;
    base_unit?: { id: number; name: string; code: string } | null;
    product_units: ProductUnitOption[];
};

type SupplierOption = {
    id: number;
    name: string;
};

type TypeOption = {
    value: 'in' | 'out' | 'adjustment';
    label: string;
};

type Props = {
    movements: MovementRow[];
    products: ProductOption[];
    suppliers: SupplierOption[];
    types: TypeOption[];
};

const NONE_VALUE = '__none__';

function movementBadgeVariant(
    type: MovementTypeValue,
): 'mint' | 'rose' | 'amber' | 'lavender' {
    switch (type) {
        case 'in':
            return 'mint';
        case 'out':
            return 'rose';
        case 'adjustment':
            return 'amber';
        case 'void_reversal':
            return 'lavender';
    }
}

function movementTypeLabel(type: MovementTypeValue): string {
    switch (type) {
        case 'in':
            return 'Barang Masuk';
        case 'out':
            return 'Barang Keluar';
        case 'adjustment':
            return 'Penyesuaian';
        case 'void_reversal':
            return 'Void Reversal';
    }
}

export default function StockMovementsIndex({
    movements,
    products,
    suppliers,
    types,
}: Props) {
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | MovementTypeValue>(
        'all',
    );
    const [dialogOpen, setDialogOpen] = useState(false);

    const form = useForm({
        product_id: products[0] ? String(products[0].id) : '',
        product_unit_id: '',
        type: 'in' as 'in' | 'out' | 'adjustment',
        quantity: '1',
        base_unit_cost: '',
        supplier_id: NONE_VALUE,
        notes: '',
    });

    const { data, setData, processing, errors, reset, clearErrors, transform } =
        form;

    const inCount = movements.filter((m) => m.type === 'in').length;
    const outCount = movements.filter((m) => m.type === 'out').length;

    const filteredMovements = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return movements.filter((movement) => {
            if (typeFilter !== 'all' && movement.type !== typeFilter) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return (
                (movement.product?.name ?? '')
                    .toLowerCase()
                    .includes(keyword) ||
                (movement.product?.sku ?? '').toLowerCase().includes(keyword) ||
                (movement.supplier?.name ?? '')
                    .toLowerCase()
                    .includes(keyword) ||
                (movement.notes ?? '').toLowerCase().includes(keyword)
            );
        });
    }, [movements, search, typeFilter]);

    const selectedProduct = products.find(
        (p) => String(p.id) === data.product_id,
    );
    const selectedUnit = selectedProduct?.product_units.find(
        (u) => String(u.id) === data.product_unit_id,
    );
    const conversionFactor = selectedUnit?.conversion_factor ?? 1;
    const rawQty = Number.parseInt(data.quantity, 10);
    const validQty = Number.isNaN(rawQty) ? 0 : rawQty;
    const signedInputQty = data.type === 'out' ? -Math.abs(validQty) : validQty;
    const previewDelta = signedInputQty * conversionFactor;
    const previewAfter = (selectedProduct?.stock ?? 0) + previewDelta;

    function openDialog(): void {
        clearErrors();
        const firstProduct = products[0];
        const baseUnit = firstProduct?.product_units.find((u) => u.is_base);

        setData({
            product_id: firstProduct ? String(firstProduct.id) : '',
            product_unit_id: baseUnit ? String(baseUnit.id) : '',
            type: 'in',
            quantity: '1',
            base_unit_cost: '',
            supplier_id: NONE_VALUE,
            notes: '',
        });
        setDialogOpen(true);
    }

    function closeDialog(): void {
        setDialogOpen(false);
        reset();
        clearErrors();
    }

    function handleProductChange(productId: string): void {
        const nextProduct = products.find((p) => String(p.id) === productId);
        const baseUnit = nextProduct?.product_units.find((u) => u.is_base);

        setData((current) => ({
            ...current,
            product_id: productId,
            product_unit_id: baseUnit ? String(baseUnit.id) : '',
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        transform((current) => ({
            product_id: Number(current.product_id),
            product_unit_id:
                current.product_unit_id.trim() === ''
                    ? null
                    : Number(current.product_unit_id),
            type: current.type,
            quantity: Number.parseInt(current.quantity, 10) || 0,
            base_unit_cost:
                current.type === 'in' && current.base_unit_cost.trim() !== ''
                    ? Number.parseInt(current.base_unit_cost, 10)
                    : null,
            supplier_id:
                current.type === 'in' && current.supplier_id !== NONE_VALUE
                    ? Number(current.supplier_id)
                    : null,
            notes: current.notes.trim() || null,
        }));

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: closeDialog,
        });
    }

    return (
        <>
            <Head title="Mutasi Stok" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Mutasi Stok"
                    description="Ledger audit seluruh barang masuk, barang keluar, dan penyesuaian stok. Semua satuan otomatis dikonversi ke satuan dasar."
                    icon={ArrowLeftRight}
                    tone="sky"
                    action={
                        <Button
                            onClick={openDialog}
                            disabled={products.length === 0}
                        >
                            <Plus className="size-4" />
                            Catat Mutasi Stok
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Total Mutasi"
                        value={movements.length}
                        hint="Maks. 150 terbaru"
                        tone="neutral"
                    />
                    <StatCard
                        label="Barang Masuk"
                        value={inCount}
                        tone="mint"
                    />
                    <StatCard
                        label="Barang Keluar"
                        value={outCount}
                        tone="rose"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari barang, SKU, supplier, catatan..."
                                className="pl-9"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-muted/50 p-1">
                            {(
                                [
                                    { value: 'all', label: 'Semua' },
                                    { value: 'in', label: 'Masuk' },
                                    { value: 'out', label: 'Keluar' },
                                    {
                                        value: 'adjustment',
                                        label: 'Penyesuaian',
                                    },
                                ] as const
                            ).map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setTypeFilter(option.value)}
                                    className={cn(
                                        'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                        typeFilter === option.value
                                            ? 'bg-card text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">
                                            Waktu (WIB)
                                        </th>
                                        <th className="px-5 py-3">Barang</th>
                                        <th className="px-5 py-3">Jenis</th>
                                        <th className="px-5 py-3 text-right">
                                            Input &amp; Konversi
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Saldo Stok
                                        </th>
                                        <th className="px-5 py-3">
                                            Supplier &amp; Catatan
                                        </th>
                                        <th className="px-5 py-3">Pencatat</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredMovements.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {movements.length === 0
                                                    ? 'Belum ada riwayat mutasi stok.'
                                                    : 'Tidak ada mutasi stok yang cocok dengan filter.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMovements.map((movement) => {
                                            const baseUnitName =
                                                movement.product?.base_unit
                                                    ?.name ?? 'Pcs';
                                            const isPositive =
                                                movement.quantity_delta >= 0;

                                            return (
                                                <tr
                                                    key={movement.id}
                                                    className="transition-colors hover:bg-muted/30"
                                                >
                                                    <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {formatDateTimeWib(
                                                            movement.occurred_at,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="font-medium text-foreground">
                                                                {movement
                                                                    .product
                                                                    ?.name ??
                                                                    '-'}
                                                            </span>
                                                            <span className="font-mono text-[11px] text-muted-foreground">
                                                                {
                                                                    movement
                                                                        .product
                                                                        ?.sku
                                                                }
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={movementBadgeVariant(
                                                                movement.type,
                                                            )}
                                                        >
                                                            {isPositive ? (
                                                                <ArrowDownRight className="size-3" />
                                                            ) : (
                                                                <ArrowUpRight className="size-3" />
                                                            )}
                                                            {movementTypeLabel(
                                                                movement.type,
                                                            )}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div
                                                            className={cn(
                                                                'font-semibold',
                                                                isPositive
                                                                    ? 'text-pastel-mint-foreground'
                                                                    : 'text-pastel-rose-foreground',
                                                            )}
                                                        >
                                                            {isPositive
                                                                ? '+'
                                                                : ''}
                                                            {formatNumber(
                                                                movement.quantity_delta,
                                                            )}{' '}
                                                            {baseUnitName}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {
                                                                movement.input_quantity
                                                            }{' '}
                                                            {
                                                                movement.input_unit_name
                                                            }
                                                            {movement.conversion_factor >
                                                                1 &&
                                                                ` × ${movement.conversion_factor}`}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {formatNumber(
                                                            movement.stock_before,
                                                        )}{' '}
                                                        →{' '}
                                                        <span className="font-medium text-foreground">
                                                            {formatNumber(
                                                                movement.stock_after,
                                                            )}
                                                        </span>
                                                    </td>
                                                    <td className="max-w-xs px-5 py-3.5">
                                                        <div className="flex flex-col gap-0.5">
                                                            {movement.supplier
                                                                ?.name && (
                                                                <span className="text-xs font-medium text-foreground">
                                                                    {
                                                                        movement
                                                                            .supplier
                                                                            .name
                                                                    }
                                                                </span>
                                                            )}
                                                            <span className="truncate text-xs text-muted-foreground">
                                                                {movement.notes ||
                                                                    '-'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 whitespace-nowrap text-foreground">
                                                        {movement.created_by
                                                            ?.name ?? '-'}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={dialogOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        closeDialog();
                    }
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Catat Mutasi Stok</DialogTitle>
                        <DialogDescription>
                            Pilih barang dan satuan input. Sistem otomatis
                            mengonversi jumlah ke satuan dasar secara atomik.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="movement-product">Barang</Label>
                            <Select
                                value={data.product_id}
                                onValueChange={handleProductChange}
                            >
                                <SelectTrigger
                                    id="movement-product"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih barang" />
                                </SelectTrigger>
                                <SelectContent>
                                    {products.map((product) => (
                                        <SelectItem
                                            key={product.id}
                                            value={String(product.id)}
                                        >
                                            {product.name} ({product.sku})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {selectedProduct && (
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    Stok tersedia saat ini:{' '}
                                    <span className="font-medium text-foreground">
                                        {formatNumber(selectedProduct.stock)}{' '}
                                        {selectedProduct.base_unit?.name ??
                                            'Pcs'}
                                    </span>
                                </p>
                            )}
                            <InputError message={errors.product_id} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="movement-type">
                                    Jenis Mutasi
                                </Label>
                                <Select
                                    value={data.type}
                                    onValueChange={(value) =>
                                        setData(
                                            'type',
                                            value as
                                                | 'in'
                                                | 'out'
                                                | 'adjustment',
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="movement-type"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih jenis" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {types.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.type} />
                            </div>

                            <div className="flex flex-col gap-2">
                                <Label htmlFor="movement-unit">
                                    Satuan Input
                                </Label>
                                <Select
                                    value={data.product_unit_id}
                                    onValueChange={(value) =>
                                        setData('product_unit_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="movement-unit"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Pilih satuan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(
                                            selectedProduct?.product_units ?? []
                                        ).map((pu) => (
                                            <SelectItem
                                                key={pu.id}
                                                value={String(pu.id)}
                                            >
                                                {pu.unit?.name ?? 'Satuan'} (isi{' '}
                                                {pu.conversion_factor})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.product_unit_id} />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="movement-qty">
                                Jumlah{' '}
                                {data.type === 'adjustment' && (
                                    <span className="font-normal text-muted-foreground">
                                        (gunakan minus untuk pengurangan, mis.
                                        -3)
                                    </span>
                                )}
                            </Label>
                            <Input
                                id="movement-qty"
                                type="number"
                                step={1}
                                min={data.type === 'adjustment' ? undefined : 1}
                                value={data.quantity}
                                onChange={(e) =>
                                    setData('quantity', e.target.value)
                                }
                                className="tabular-nums"
                                required
                            />
                            <InputError message={errors.quantity} />
                        </div>

                        {selectedProduct && (
                            <div
                                className={cn(
                                    'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm tabular-nums',
                                    previewAfter < 0
                                        ? 'border-pastel-rose-border bg-pastel-rose/40 text-pastel-rose-foreground'
                                        : 'border-pastel-mint-border bg-pastel-mint/35 text-pastel-mint-foreground',
                                )}
                            >
                                <span>
                                    Dampak: {previewDelta > 0 ? '+' : ''}
                                    {formatNumber(previewDelta)}{' '}
                                    {selectedProduct.base_unit?.name ?? 'Pcs'}
                                </span>
                                <span className="font-semibold">
                                    Saldo akhir: {formatNumber(previewAfter)}{' '}
                                    {selectedProduct.base_unit?.name ?? 'Pcs'}
                                </span>
                            </div>
                        )}

                        {data.type === 'in' && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="movement-supplier">
                                        Supplier{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Select
                                        value={data.supplier_id}
                                        onValueChange={(value) =>
                                            setData('supplier_id', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="movement-supplier"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Pilih supplier" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={NONE_VALUE}>
                                                Tanpa supplier
                                            </SelectItem>
                                            {suppliers.map((supplier) => (
                                                <SelectItem
                                                    key={supplier.id}
                                                    value={String(supplier.id)}
                                                >
                                                    {supplier.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.supplier_id} />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="movement-cost">
                                        HPP Dasar{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="movement-cost"
                                        type="number"
                                        min={0}
                                        step={1}
                                        value={data.base_unit_cost}
                                        onChange={(e) =>
                                            setData(
                                                'base_unit_cost',
                                                e.target.value,
                                            )
                                        }
                                        placeholder={
                                            selectedProduct
                                                ? formatRupiah(
                                                      selectedProduct.base_cost_price,
                                                  )
                                                : 'Default HPP barang'
                                        }
                                        className="tabular-nums"
                                    />
                                    <InputError
                                        message={errors.base_unit_cost}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="movement-notes">
                                Catatan{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="movement-notes"
                                value={data.notes}
                                onChange={(e) =>
                                    setData('notes', e.target.value)
                                }
                                placeholder="Contoh: Kulakan mingguan / barang rusak / hasil opname"
                            />
                            <InputError message={errors.notes} />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={closeDialog}
                                disabled={processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing && <Spinner />}
                                Simpan Mutasi
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

StockMovementsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Mutasi Stok',
            href: index(),
        },
    ],
};
