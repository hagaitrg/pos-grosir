import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, History, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { edit, index } from '@/routes/products';

type ProductSummary = {
    id: number;
    sku: string;
    name: string;
    base_cost_price: number;
    stock: number;
    category?: { id: number; name: string } | null;
    base_unit?: { id: number; name: string; code: string } | null;
};

type PriceHistoryRow = {
    id: number;
    unit_name_snapshot: string;
    old_cost_price: number | null;
    new_cost_price: number | null;
    old_selling_price: number | null;
    new_selling_price: number | null;
    reason: string | null;
    created_at: string | null;
    changed_by?: { id: number; name: string } | null;
};

type Props = {
    product: ProductSummary;
    histories: PriceHistoryRow[];
};

export default function ProductPriceHistories({ product, histories }: Props) {
    const baseUnitName = product.base_unit?.name ?? 'Pcs';

    return (
        <>
            <Head title={`Riwayat Harga — ${product.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Riwayat Perubahan Harga"
                    description={`${product.name} (${product.sku})${product.category?.name ? ` • ${product.category.name}` : ''}`}
                    icon={History}
                    tone="lavender"
                    action={
                        <div className="flex items-center gap-2">
                            <Button variant="outline" asChild>
                                <Link href={index()}>
                                    <ArrowLeft className="size-4" />
                                    Kembali
                                </Link>
                            </Button>
                            <Button asChild>
                                <Link href={edit(product.id)}>
                                    <Pencil className="size-4" />
                                    Edit Harga
                                </Link>
                            </Button>
                        </div>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="HPP Dasar Saat Ini"
                        value={formatRupiah(product.base_cost_price)}
                        hint={`per ${baseUnitName}`}
                        tone="amber"
                    />
                    <StatCard
                        label="Stok Saat Ini"
                        value={`${formatNumber(product.stock)} ${baseUnitName}`}
                        tone="sky"
                    />
                    <StatCard
                        label="Total Catatan Riwayat"
                        value={histories.length}
                        tone="lavender"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">
                                            Waktu (WIB)
                                        </th>
                                        <th className="px-5 py-3">
                                            Jenis &amp; Satuan
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Harga Lama
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Harga Baru
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Selisih
                                        </th>
                                        <th className="px-5 py-3">Alasan</th>
                                        <th className="px-5 py-3">
                                            Diubah Oleh
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {histories.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={7}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                Belum ada riwayat perubahan
                                                harga untuk barang ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        histories.map((entry) => {
                                            const isCostChange =
                                                entry.new_cost_price !== null;
                                            const oldPrice = isCostChange
                                                ? entry.old_cost_price
                                                : entry.old_selling_price;
                                            const newPrice = isCostChange
                                                ? entry.new_cost_price
                                                : entry.new_selling_price;
                                            const diff =
                                                oldPrice !== null &&
                                                newPrice !== null
                                                    ? newPrice - oldPrice
                                                    : null;

                                            return (
                                                <tr
                                                    key={entry.id}
                                                    className="transition-colors hover:bg-muted/30"
                                                >
                                                    <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {formatDateTimeWib(
                                                            entry.created_at,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <Badge
                                                                variant={
                                                                    isCostChange
                                                                        ? 'amber'
                                                                        : 'sky'
                                                                }
                                                            >
                                                                {isCostChange
                                                                    ? 'HPP Dasar'
                                                                    : 'Harga Jual'}
                                                            </Badge>
                                                            <span className="font-medium text-foreground">
                                                                {
                                                                    entry.unit_name_snapshot
                                                                }
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {oldPrice !== null
                                                            ? formatRupiah(
                                                                  oldPrice,
                                                              )
                                                            : 'Awal'}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                                                        {newPrice !== null
                                                            ? formatRupiah(
                                                                  newPrice,
                                                              )
                                                            : '-'}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        {diff !== null &&
                                                        diff !== 0 ? (
                                                            <Badge
                                                                variant={
                                                                    diff > 0
                                                                        ? 'rose'
                                                                        : 'mint'
                                                                }
                                                                className="tabular-nums"
                                                            >
                                                                {diff > 0
                                                                    ? '+'
                                                                    : ''}
                                                                {formatRupiah(
                                                                    diff,
                                                                )}
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                -
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="max-w-xs truncate px-5 py-3.5 text-muted-foreground">
                                                        {entry.reason || '-'}
                                                    </td>
                                                    <td className="px-5 py-3.5 whitespace-nowrap text-foreground">
                                                        {entry.changed_by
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
        </>
    );
}

ProductPriceHistories.layout = {
    breadcrumbs: [
        {
            title: 'Daftar Barang',
            href: index(),
        },
        {
            title: 'Riwayat Perubahan Harga',
            href: '#',
        },
    ],
};
