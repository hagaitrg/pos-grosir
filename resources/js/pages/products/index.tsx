import { Head, Link, router } from '@inertiajs/react';
import { History, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import type { EditableProduct } from '@/components/products/product-form';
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
import { Spinner } from '@/components/ui/spinner';
import { formatNumber, formatRupiah, formatStockBreakdown } from '@/lib/format';
import { cn } from '@/lib/utils';
import { create, destroy, edit, index } from '@/routes/products';
import { index as priceHistoriesIndex } from '@/routes/products/price-histories';

type ProductRow = EditableProduct & {
    category?: { id: number; name: string } | null;
    base_unit?: { id: number; name: string; code: string } | null;
};

type Props = {
    products: ProductRow[];
};

export default function ProductsIndex({ products }: Props) {
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<'all' | 'active' | 'low_stock'>('all');
    const [deletingItem, setDeletingItem] = useState<ProductRow | null>(null);
    const [deleting, setDeleting] = useState(false);

    const activeCount = products.filter((p) => p.is_active).length;
    const lowStockCount = products.filter(
        (p) => p.is_active && p.stock <= p.min_stock,
    ).length;

    const filteredProducts = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return products.filter((product) => {
            if (filter === 'active' && !product.is_active) {
                return false;
            }

            if (
                filter === 'low_stock' &&
                (!product.is_active || product.stock > product.min_stock)
            ) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return (
                product.name.toLowerCase().includes(keyword) ||
                product.sku.toLowerCase().includes(keyword) ||
                (product.category?.name ?? '').toLowerCase().includes(keyword)
            );
        });
    }, [products, search, filter]);

    function handleConfirmDelete(): void {
        if (!deletingItem) {
            return;
        }

        setDeleting(true);
        router.delete(destroy.url(deletingItem.id), {
            preserveScroll: true,
            onSuccess: () => setDeletingItem(null),
            onFinish: () => setDeleting(false),
        });
    }

    return (
        <>
            <Head title="Daftar Barang" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Daftar Barang"
                    description="Kelola barang grosir, harga multi-satuan (Pcs, 1/2 Lusin, Lusin, Dus), dan pantau stok dalam satuan dasar."
                    icon={Package}
                    tone="mint"
                    action={
                        <Button asChild>
                            <Link href={create()}>
                                <Plus className="size-4" />
                                Tambah Barang
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Total Barang"
                        value={products.length}
                        tone="neutral"
                    />
                    <StatCard
                        label="Barang Aktif"
                        value={activeCount}
                        tone="mint"
                    />
                    <StatCard
                        label="Stok Menipis"
                        value={lowStockCount}
                        hint="Di bawah minimum"
                        tone="amber"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama, SKU, atau kategori..."
                                className="pl-9"
                            />
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/50 p-1">
                            {(
                                [
                                    { value: 'all', label: 'Semua' },
                                    { value: 'active', label: 'Aktif' },
                                    {
                                        value: 'low_stock',
                                        label: 'Stok Menipis',
                                    },
                                ] as const
                            ).map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setFilter(option.value)}
                                    className={cn(
                                        'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                        filter === option.value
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
                                        <th className="px-5 py-3">Barang</th>
                                        <th className="px-5 py-3 text-right">
                                            HPP Dasar
                                        </th>
                                        <th className="px-5 py-3">
                                            Harga Multi-Satuan
                                        </th>
                                        <th className="px-5 py-3">Stok</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredProducts.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {products.length === 0
                                                    ? 'Belum ada data barang. Tambahkan barang pertama Anda.'
                                                    : 'Tidak ada barang yang cocok dengan pencarian atau filter.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredProducts.map((product) => {
                                            const baseUnitName =
                                                product.base_unit?.name ??
                                                'Pcs';
                                            const isLowStock =
                                                product.is_active &&
                                                product.stock <=
                                                    product.min_stock;
                                            const breakdown =
                                                formatStockBreakdown(
                                                    product.stock,
                                                    baseUnitName,
                                                    product.product_units,
                                                );

                                            return (
                                                <tr
                                                    key={product.id}
                                                    className="transition-colors hover:bg-muted/30"
                                                >
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-col gap-1">
                                                            <span className="font-medium text-foreground">
                                                                {product.name}
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                                                                    {
                                                                        product.sku
                                                                    }
                                                                </span>
                                                                {product
                                                                    .category
                                                                    ?.name && (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        {
                                                                            product
                                                                                .category
                                                                                .name
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div className="font-medium text-foreground">
                                                            {formatRupiah(
                                                                product.base_cost_price,
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            per {baseUnitName}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {product.product_units.map(
                                                                (pu) => (
                                                                    <Badge
                                                                        key={
                                                                            pu.id
                                                                        }
                                                                        variant={
                                                                            pu.is_base
                                                                                ? 'sky'
                                                                                : 'outline'
                                                                        }
                                                                        className="tabular-nums"
                                                                    >
                                                                        {pu.unit
                                                                            ?.name ??
                                                                            'Satuan'}
                                                                        :{' '}
                                                                        {formatRupiah(
                                                                            pu.selling_price,
                                                                        )}
                                                                    </Badge>
                                                                ),
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 whitespace-nowrap">
                                                        <div className="flex flex-col gap-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-semibold text-foreground tabular-nums">
                                                                    {formatNumber(
                                                                        product.stock,
                                                                    )}{' '}
                                                                    {
                                                                        baseUnitName
                                                                    }
                                                                </span>
                                                                {isLowStock && (
                                                                    <Badge variant="amber">
                                                                        Menipis
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {breakdown && (
                                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                                    ≈{' '}
                                                                    {breakdown}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                product.is_active
                                                                    ? 'mint'
                                                                    : 'rose'
                                                            }
                                                        >
                                                            {product.is_active
                                                                ? 'Aktif'
                                                                : 'Nonaktif'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                asChild
                                                            >
                                                                <Link
                                                                    href={priceHistoriesIndex(
                                                                        product.id,
                                                                    )}
                                                                >
                                                                    <History className="size-3.5" />
                                                                    Riwayat
                                                                </Link>
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                asChild
                                                            >
                                                                <Link
                                                                    href={edit(
                                                                        product.id,
                                                                    )}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                    Edit
                                                                </Link>
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        product,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Hapus
                                                            </Button>
                                                        </div>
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
                open={deletingItem !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) {
                        setDeletingItem(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Hapus Barang</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus{' '}
                            <span className="font-medium text-foreground">
                                {deletingItem?.name}
                            </span>
                            ? Barang yang sudah memiliki riwayat mutasi stok
                            tidak dapat dihapus.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDeletingItem(null)}
                            disabled={deleting}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={handleConfirmDelete}
                            disabled={deleting}
                        >
                            {deleting && <Spinner />}
                            Ya, Hapus
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

ProductsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Daftar Barang',
            href: index(),
        },
    ],
};
