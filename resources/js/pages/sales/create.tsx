import { Head, Link, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Banknote,
    Building2,
    Plus,
    ShoppingCart,
    Trash2,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { create, index, store } from '@/routes/sales';

type ProductUnitOption = {
    id: number;
    unit_id: number;
    conversion_factor: number;
    selling_price: number;
    is_base: boolean;
    is_default_sale: boolean;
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

type PaymentMethodOption = {
    value: 'cash' | 'bank_transfer';
    label: string;
};

type CartItemForm = {
    product_id: string;
    product_unit_id: string;
    quantity: string;
};

type Props = {
    products: ProductOption[];
    paymentMethods: PaymentMethodOption[];
};

function defaultUnitForProduct(
    product: ProductOption | undefined,
): ProductUnitOption | undefined {
    if (!product) {
        return undefined;
    }

    return (
        product.product_units.find((pu) => pu.is_default_sale) ??
        product.product_units.find((pu) => pu.is_base) ??
        product.product_units[0]
    );
}

export default function SalesCreate({ products, paymentMethods }: Props) {
    const initialProduct = products[0];
    const initialUnit = defaultUnitForProduct(initialProduct);

    const form = useForm({
        customer_name: '',
        payment_method: 'cash' as 'cash' | 'bank_transfer',
        discount: '0',
        notes: '',
        items: [
            {
                product_id: initialProduct ? String(initialProduct.id) : '',
                product_unit_id: initialUnit ? String(initialUnit.id) : '',
                quantity: '1',
            },
        ] as CartItemForm[],
    });

    const { data, setData, processing, errors, transform } = form;
    const errorMap = errors as Record<string, string | undefined>;

    const productMap = useMemo(() => {
        const map = new Map<string, ProductOption>();

        for (const product of products) {
            map.set(String(product.id), product);
        }

        return map;
    }, [products]);

    const cartSummary = useMemo(() => {
        const requiredBaseByProduct = new Map<string, number>();
        let subtotal = 0;
        let totalCost = 0;

        const rows = data.items.map((row) => {
            const product = productMap.get(row.product_id);
            const productUnit = product?.product_units.find(
                (pu) => String(pu.id) === row.product_unit_id,
            );
            const parsedQty = Number.parseInt(row.quantity, 10);
            const qty =
                Number.isNaN(parsedQty) || parsedQty < 0 ? 0 : parsedQty;
            const factor = productUnit?.conversion_factor ?? 1;
            const baseQty = qty * factor;
            const unitPrice = productUnit?.selling_price ?? 0;
            const baseCost = product?.base_cost_price ?? 0;
            const lineSubtotal = qty * unitPrice;
            const lineCost = baseQty * baseCost;

            if (product) {
                requiredBaseByProduct.set(
                    row.product_id,
                    (requiredBaseByProduct.get(row.product_id) ?? 0) + baseQty,
                );
            }

            subtotal += lineSubtotal;
            totalCost += lineCost;

            return {
                product,
                productUnit,
                qty,
                factor,
                baseQty,
                unitPrice,
                lineSubtotal,
                lineCost,
            };
        });

        const parsedDiscount = Number.parseInt(data.discount, 10);
        const discount =
            Number.isNaN(parsedDiscount) || parsedDiscount < 0
                ? 0
                : parsedDiscount;
        const total = subtotal - discount;
        const grossProfit = total - totalCost;

        const overStockProducts = new Map<
            string,
            { required: number; available: number }
        >();

        for (const [productId, required] of requiredBaseByProduct.entries()) {
            const product = productMap.get(productId);

            if (product && required > product.stock) {
                overStockProducts.set(productId, {
                    required,
                    available: product.stock,
                });
            }
        }

        return {
            rows,
            subtotal,
            discount,
            total,
            totalCost,
            grossProfit,
            overStockProducts,
        };
    }, [data.items, data.discount, productMap]);

    function updateItem(index: number, next: Partial<CartItemForm>): void {
        setData(
            'items',
            data.items.map((item, idx) =>
                idx === index ? { ...item, ...next } : item,
            ),
        );
    }

    function handleProductChange(index: number, productId: string): void {
        const nextProduct = productMap.get(productId);
        const nextUnit = defaultUnitForProduct(nextProduct);

        updateItem(index, {
            product_id: productId,
            product_unit_id: nextUnit ? String(nextUnit.id) : '',
        });
    }

    function addItem(): void {
        const fallbackProduct = products[0];
        const fallbackUnit = defaultUnitForProduct(fallbackProduct);

        setData('items', [
            ...data.items,
            {
                product_id: fallbackProduct ? String(fallbackProduct.id) : '',
                product_unit_id: fallbackUnit ? String(fallbackUnit.id) : '',
                quantity: '1',
            },
        ]);
    }

    function removeItem(index: number): void {
        if (data.items.length <= 1) {
            return;
        }

        setData(
            'items',
            data.items.filter((_, idx) => idx !== index),
        );
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        transform((current) => ({
            customer_name: current.customer_name.trim() || null,
            payment_method: current.payment_method,
            discount: Math.max(0, Number.parseInt(current.discount, 10) || 0),
            notes: current.notes.trim() || null,
            items: current.items.map((item) => ({
                product_id: Number(item.product_id),
                product_unit_id: Number(item.product_unit_id),
                quantity: Number.parseInt(item.quantity, 10) || 0,
            })),
        }));

        form.post(store.url());
    }

    const hasStockWarning = cartSummary.overStockProducts.size > 0;
    const discountTooHigh = cartSummary.discount > cartSummary.subtotal;

    return (
        <>
            <Head title="Catat Penjualan" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Catat Penjualan"
                    description="Pilih barang dan satuan grosir (Pcs, 1/2 Lusin, Lusin, Dus). Stok dan kas masuk tercatat otomatis dalam satu transaksi atomik."
                    icon={ShoppingCart}
                    tone="mint"
                    action={
                        <Button variant="outline" asChild>
                            <Link href={index()}>
                                <ArrowLeft className="size-4" />
                                Kembali
                            </Link>
                        </Button>
                    }
                />

                {products.length === 0 ? (
                    <Card className="border-pastel-amber-border/80 bg-pastel-amber/25">
                        <CardContent className="flex items-center gap-3 py-6 text-sm text-pastel-amber-foreground">
                            <AlertTriangle className="size-5 shrink-0" />
                            <span>
                                Belum ada barang aktif dengan satuan jual yang
                                tersedia. Tambahkan barang terlebih dahulu di
                                menu Daftar Barang.
                            </span>
                        </CardContent>
                    </Card>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="grid gap-6 lg:grid-cols-3"
                    >
                        <Card className="gap-0 border-border/80 py-0 shadow-xs lg:col-span-2">
                            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                                <div>
                                    <CardTitle className="text-base">
                                        Daftar Barang Belanja
                                    </CardTitle>
                                    <CardDescription>
                                        Satu barang boleh ditambahkan lebih dari
                                        sekali dengan satuan berbeda.
                                    </CardDescription>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addItem}
                                >
                                    <Plus className="size-4" />
                                    Tambah Baris
                                </Button>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-4 p-5">
                                <InputError message={errorMap.items} />

                                {data.items.map((item, idx) => {
                                    const rowInfo = cartSummary.rows[idx];
                                    const product = rowInfo?.product;
                                    const overStock =
                                        cartSummary.overStockProducts.get(
                                            item.product_id,
                                        );
                                    const baseUnitName =
                                        product?.base_unit?.name ?? 'Pcs';

                                    return (
                                        <div
                                            key={idx}
                                            className={cn(
                                                'flex flex-col gap-3 rounded-xl border p-4',
                                                overStock
                                                    ? 'border-pastel-rose-border bg-pastel-rose/20'
                                                    : 'border-border/80 bg-muted/20',
                                            )}
                                        >
                                            <div className="grid gap-3 md:grid-cols-12">
                                                <div className="flex flex-col gap-1.5 md:col-span-5">
                                                    <Label
                                                        htmlFor={`item-product-${idx}`}
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Barang
                                                    </Label>
                                                    <Select
                                                        value={item.product_id}
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            handleProductChange(
                                                                idx,
                                                                value,
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            id={`item-product-${idx}`}
                                                            className="w-full bg-card"
                                                        >
                                                            <SelectValue placeholder="Pilih barang" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {products.map(
                                                                (option) => (
                                                                    <SelectItem
                                                                        key={
                                                                            option.id
                                                                        }
                                                                        value={String(
                                                                            option.id,
                                                                        )}
                                                                    >
                                                                        {
                                                                            option.name
                                                                        }{' '}
                                                                        (stok{' '}
                                                                        {formatNumber(
                                                                            option.stock,
                                                                        )}{' '}
                                                                        {option
                                                                            .base_unit
                                                                            ?.name ??
                                                                            'Pcs'}
                                                                        )
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectContent>
                                                    </Select>
                                                    <InputError
                                                        message={
                                                            errorMap[
                                                                `items.${idx}.product_id`
                                                            ]
                                                        }
                                                    />
                                                </div>

                                                <div className="flex flex-col gap-1.5 md:col-span-4">
                                                    <Label
                                                        htmlFor={`item-unit-${idx}`}
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Satuan &amp; Harga
                                                    </Label>
                                                    <Select
                                                        value={
                                                            item.product_unit_id
                                                        }
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            updateItem(idx, {
                                                                product_unit_id:
                                                                    value,
                                                            })
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            id={`item-unit-${idx}`}
                                                            className="w-full bg-card"
                                                        >
                                                            <SelectValue placeholder="Pilih satuan" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {(
                                                                product?.product_units ??
                                                                []
                                                            ).map((pu) => (
                                                                <SelectItem
                                                                    key={pu.id}
                                                                    value={String(
                                                                        pu.id,
                                                                    )}
                                                                >
                                                                    {pu.unit
                                                                        ?.name ??
                                                                        'Satuan'}{' '}
                                                                    (isi{' '}
                                                                    {
                                                                        pu.conversion_factor
                                                                    }
                                                                    ) —{' '}
                                                                    {formatRupiah(
                                                                        pu.selling_price,
                                                                    )}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <InputError
                                                        message={
                                                            errorMap[
                                                                `items.${idx}.product_unit_id`
                                                            ]
                                                        }
                                                    />
                                                </div>

                                                <div className="flex flex-col gap-1.5 md:col-span-2">
                                                    <Label
                                                        htmlFor={`item-qty-${idx}`}
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Jumlah
                                                    </Label>
                                                    <Input
                                                        id={`item-qty-${idx}`}
                                                        type="number"
                                                        min={1}
                                                        step={1}
                                                        value={item.quantity}
                                                        onChange={(e) =>
                                                            updateItem(idx, {
                                                                quantity:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className="bg-card tabular-nums"
                                                        required
                                                    />
                                                    <InputError
                                                        message={
                                                            errorMap[
                                                                `items.${idx}.quantity`
                                                            ]
                                                        }
                                                    />
                                                </div>

                                                <div className="flex items-end justify-end md:col-span-1">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        onClick={() =>
                                                            removeItem(idx)
                                                        }
                                                        disabled={
                                                            data.items.length <=
                                                            1
                                                        }
                                                        title="Hapus baris"
                                                        className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                                    >
                                                        <Trash2 className="size-4" />
                                                    </Button>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs tabular-nums">
                                                <div className="text-muted-foreground">
                                                    Potong stok:{' '}
                                                    <span className="font-medium text-foreground">
                                                        {formatNumber(
                                                            rowInfo?.baseQty ??
                                                                0,
                                                        )}{' '}
                                                        {baseUnitName}
                                                    </span>
                                                    {product && (
                                                        <span>
                                                            {' '}
                                                            (tersedia{' '}
                                                            {formatNumber(
                                                                product.stock,
                                                            )}{' '}
                                                            {baseUnitName})
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="font-semibold text-foreground">
                                                    Subtotal:{' '}
                                                    {formatRupiah(
                                                        rowInfo?.lineSubtotal ??
                                                            0,
                                                    )}
                                                </div>
                                            </div>

                                            {overStock && (
                                                <div className="flex items-center gap-2 text-xs font-medium text-pastel-rose-foreground tabular-nums">
                                                    <AlertTriangle className="size-3.5 shrink-0" />
                                                    <span>
                                                        Total kebutuhan{' '}
                                                        {formatNumber(
                                                            overStock.required,
                                                        )}{' '}
                                                        {baseUnitName} melebihi
                                                        stok tersedia (
                                                        {formatNumber(
                                                            overStock.available,
                                                        )}{' '}
                                                        {baseUnitName}).
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </CardContent>
                        </Card>

                        <Card className="h-fit gap-0 border-border/80 py-0 shadow-xs">
                            <CardHeader className="border-b border-border/70 px-5 py-4">
                                <CardTitle className="text-base">
                                    Ringkasan &amp; Pembayaran
                                </CardTitle>
                                <CardDescription>
                                    Penjualan fase 1 dicatat lunas dengan metode
                                    Tunai atau Transfer Bank.
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-4 p-5">
                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="sale-customer">
                                        Nama Pelanggan{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="sale-customer"
                                        value={data.customer_name}
                                        onChange={(e) =>
                                            setData(
                                                'customer_name',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Toko Berkah / Umum"
                                    />
                                    <InputError
                                        message={errorMap.customer_name}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <Label>Metode Pembayaran</Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {paymentMethods.map((method) => {
                                            const active =
                                                data.payment_method ===
                                                method.value;
                                            const isCash =
                                                method.value === 'cash';

                                            return (
                                                <button
                                                    key={method.value}
                                                    type="button"
                                                    onClick={() =>
                                                        setData(
                                                            'payment_method',
                                                            method.value,
                                                        )
                                                    }
                                                    className={cn(
                                                        'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                                                        active && isCash
                                                            ? 'border-pastel-mint-border bg-pastel-mint text-pastel-mint-foreground'
                                                            : active && !isCash
                                                              ? 'border-pastel-sky-border bg-pastel-sky text-pastel-sky-foreground'
                                                              : 'border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                                    )}
                                                >
                                                    {isCash ? (
                                                        <Banknote className="size-4" />
                                                    ) : (
                                                        <Building2 className="size-4" />
                                                    )}
                                                    {method.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <InputError
                                        message={errorMap.payment_method}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="sale-discount">
                                        Diskon (Rp){' '}
                                        <span className="font-normal text-muted-foreground">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="sale-discount"
                                        type="number"
                                        min={0}
                                        step={1}
                                        value={data.discount}
                                        onChange={(e) =>
                                            setData('discount', e.target.value)
                                        }
                                        className="tabular-nums"
                                    />
                                    {discountTooHigh && (
                                        <p className="text-xs text-pastel-rose-foreground">
                                            Diskon tidak boleh melebihi subtotal
                                            penjualan.
                                        </p>
                                    )}
                                    <InputError message={errorMap.discount} />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="sale-notes">
                                        Catatan{' '}
                                        <span className="font-normal text-muted-foreground">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="sale-notes"
                                        value={data.notes}
                                        onChange={(e) =>
                                            setData('notes', e.target.value)
                                        }
                                        placeholder="Catatan transaksi atau nomor referensi"
                                    />
                                    <InputError message={errorMap.notes} />
                                </div>

                                <Separator />

                                <div className="flex flex-col gap-2 text-sm tabular-nums">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span>Subtotal</span>
                                        <span>
                                            {formatRupiah(cartSummary.subtotal)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span>Diskon</span>
                                        <span>
                                            -
                                            {formatRupiah(cartSummary.discount)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between border-t border-border/70 pt-2 text-base font-semibold text-foreground">
                                        <span>Total Bayar</span>
                                        <span>
                                            {formatRupiah(cartSummary.total)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span>Estimasi HPP</span>
                                        <span>
                                            {formatRupiah(
                                                cartSummary.totalCost,
                                            )}
                                        </span>
                                    </div>
                                    <div
                                        className={cn(
                                            'flex items-center justify-between text-xs font-medium',
                                            cartSummary.grossProfit >= 0
                                                ? 'text-pastel-mint-foreground'
                                                : 'text-pastel-rose-foreground',
                                        )}
                                    >
                                        <span>Estimasi Laba Kotor</span>
                                        <span>
                                            {formatRupiah(
                                                cartSummary.grossProfit,
                                            )}
                                        </span>
                                    </div>
                                </div>

                                <Button
                                    type="submit"
                                    className="mt-1 w-full"
                                    disabled={
                                        processing ||
                                        hasStockWarning ||
                                        discountTooHigh
                                    }
                                >
                                    {processing && <Spinner />}
                                    Simpan Penjualan
                                </Button>
                            </CardContent>
                        </Card>
                    </form>
                )}
            </div>
        </>
    );
}

SalesCreate.layout = {
    breadcrumbs: [
        {
            title: 'Penjualan',
            href: index(),
        },
        {
            title: 'Catat Penjualan',
            href: create(),
        },
    ],
};
