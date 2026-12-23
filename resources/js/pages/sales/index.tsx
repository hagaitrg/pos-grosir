import { Head, Link } from '@inertiajs/react';
import {
    Banknote,
    Building2,
    Eye,
    Plus,
    Search,
    ShoppingCart,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { create, index, show } from '@/routes/sales';

type PaymentMethodValue = 'cash' | 'bank_transfer';
type TransactionStatusValue = 'completed' | 'voided';

type SaleRow = {
    id: number;
    invoice_number: string;
    sold_at: string;
    customer_name: string | null;
    payment_method: PaymentMethodValue;
    status: TransactionStatusValue;
    subtotal: number;
    discount: number;
    total: number;
    total_cost: number;
    gross_profit: number;
    notes: string | null;
    items_count: number;
    created_by?: { id: number; name: string } | null;
    voided_by?: { id: number; name: string } | null;
};

type Props = {
    sales: SaleRow[];
    summary: {
        completed_count: number;
        completed_total: number;
        voided_count: number;
    };
};

export default function SalesIndex({ sales, summary }: Props) {
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<
        'all' | TransactionStatusValue
    >('all');
    const [paymentFilter, setPaymentFilter] = useState<
        'all' | PaymentMethodValue
    >('all');

    const filteredSales = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return sales.filter((sale) => {
            if (statusFilter !== 'all' && sale.status !== statusFilter) {
                return false;
            }

            if (
                paymentFilter !== 'all' &&
                sale.payment_method !== paymentFilter
            ) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return (
                sale.invoice_number.toLowerCase().includes(keyword) ||
                (sale.customer_name ?? '').toLowerCase().includes(keyword) ||
                (sale.notes ?? '').toLowerCase().includes(keyword) ||
                (sale.created_by?.name ?? '').toLowerCase().includes(keyword)
            );
        });
    }, [sales, search, statusFilter, paymentFilter]);

    return (
        <>
            <Head title="Penjualan" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Penjualan"
                    description="Riwayat nota grosir dengan pemotongan stok dan pencatatan kas otomatis. Koreksi dilakukan lewat mekanisme void dan input ulang."
                    icon={ShoppingCart}
                    tone="mint"
                    action={
                        <Button asChild>
                            <Link href={create()}>
                                <Plus className="size-4" />
                                Catat Penjualan
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Penjualan Selesai"
                        value={formatNumber(summary.completed_count)}
                        tone="mint"
                    />
                    <StatCard
                        label="Total Omzet Selesai"
                        value={formatRupiah(summary.completed_total)}
                        tone="mint"
                    />
                    <StatCard
                        label="Transaksi Void"
                        value={formatNumber(summary.voided_count)}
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
                                placeholder="Cari no. nota, pelanggan, kasir..."
                                className="pl-9"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/50 p-1">
                                {(
                                    [
                                        { value: 'all', label: 'Semua' },
                                        {
                                            value: 'completed',
                                            label: 'Selesai',
                                        },
                                        { value: 'voided', label: 'Void' },
                                    ] as const
                                ).map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() =>
                                            setStatusFilter(option.value)
                                        }
                                        className={cn(
                                            'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                            statusFilter === option.value
                                                ? 'bg-card text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/50 p-1">
                                {(
                                    [
                                        { value: 'all', label: 'Semua Bayar' },
                                        { value: 'cash', label: 'Tunai' },
                                        {
                                            value: 'bank_transfer',
                                            label: 'Transfer',
                                        },
                                    ] as const
                                ).map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() =>
                                            setPaymentFilter(option.value)
                                        }
                                        className={cn(
                                            'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                            paymentFilter === option.value
                                                ? 'bg-card text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">No. Nota</th>
                                        <th className="px-5 py-3">
                                            Waktu (WIB)
                                        </th>
                                        <th className="px-5 py-3">Pelanggan</th>
                                        <th className="px-5 py-3">
                                            Pembayaran
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Item
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Total &amp; Laba
                                        </th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredSales.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {sales.length === 0
                                                    ? 'Belum ada transaksi penjualan yang tercatat.'
                                                    : 'Tidak ada transaksi yang cocok dengan pencarian atau filter.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredSales.map((sale) => {
                                            const isVoided =
                                                sale.status === 'voided';
                                            const isCash =
                                                sale.payment_method === 'cash';

                                            return (
                                                <tr
                                                    key={sale.id}
                                                    className={cn(
                                                        'transition-colors hover:bg-muted/30',
                                                        isVoided &&
                                                            'opacity-80',
                                                    )}
                                                >
                                                    <td className="px-5 py-3.5 whitespace-nowrap">
                                                        <div className="flex flex-col gap-0.5">
                                                            <Link
                                                                href={show(
                                                                    sale.id,
                                                                )}
                                                                className="font-mono text-xs font-semibold text-foreground hover:text-primary hover:underline"
                                                            >
                                                                {
                                                                    sale.invoice_number
                                                                }
                                                            </Link>
                                                            <span className="text-xs text-muted-foreground">
                                                                {sale.created_by
                                                                    ?.name ??
                                                                    '-'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {formatDateTimeWib(
                                                            sale.sold_at,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-foreground">
                                                        {sale.customer_name ||
                                                            'Umum'}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                isCash
                                                                    ? 'mint'
                                                                    : 'sky'
                                                            }
                                                        >
                                                            {isCash ? (
                                                                <Banknote className="size-3" />
                                                            ) : (
                                                                <Building2 className="size-3" />
                                                            )}
                                                            {isCash
                                                                ? 'Tunai'
                                                                : 'Transfer Bank'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                        {formatNumber(
                                                            sale.items_count,
                                                        )}{' '}
                                                        baris
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <div
                                                            className={cn(
                                                                'font-semibold text-foreground',
                                                                isVoided &&
                                                                    'line-through opacity-70',
                                                            )}
                                                        >
                                                            {formatRupiah(
                                                                sale.total,
                                                            )}
                                                        </div>
                                                        <div
                                                            className={cn(
                                                                'text-xs',
                                                                sale.gross_profit >=
                                                                    0
                                                                    ? 'text-pastel-mint-foreground'
                                                                    : 'text-pastel-rose-foreground',
                                                            )}
                                                        >
                                                            Laba{' '}
                                                            {formatRupiah(
                                                                sale.gross_profit,
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                isVoided
                                                                    ? 'rose'
                                                                    : 'mint'
                                                            }
                                                        >
                                                            {isVoided
                                                                ? 'Dibatalkan'
                                                                : 'Selesai'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={show(
                                                                    sale.id,
                                                                )}
                                                            >
                                                                <Eye className="size-3.5" />
                                                                Detail
                                                            </Link>
                                                        </Button>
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

SalesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Penjualan',
            href: index(),
        },
    ],
};
