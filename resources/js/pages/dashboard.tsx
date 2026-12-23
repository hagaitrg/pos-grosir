import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    Banknote,
    BarChart3,
    Building2,
    LayoutGrid,
    Plus,
    ShoppingCart,
    Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as cashTransactionsIndex } from '@/routes/cash-transactions';
import { index as reportsIndex } from '@/routes/reports';
import { create as salesCreate, show as salesShow } from '@/routes/sales';
import { index as stockMovementsIndex } from '@/routes/stock-movements';

type PeriodSummary = {
    sales_count: number;
    sales_total: number;
    sales_cost: number;
    sales_gross_profit: number;
    sales_cash: number;
    sales_bank_transfer: number;
    cash_in_total: number;
    cash_in_cash: number;
    cash_in_bank_transfer: number;
    other_profit_income: number;
    cash_out_total: number;
    cash_out_cash: number;
    cash_out_bank_transfer: number;
    operational_expense_total: number;
    non_profit_expense_total: number;
    net_cash_flow: number;
    net_profit: number;
};

type ExpensePeriodBucket = {
    period_key: string;
    label: string;
    start_date: string;
    end_date: string;
    total: number;
    cash_total: number;
    bank_transfer_total: number;
    operational_total: number;
    non_profit_total: number;
    count: number;
};

type ExpenseCategoryRow = {
    category_id: number;
    category_name: string;
    affects_profit: boolean;
    total: number;
    cash_total: number;
    bank_transfer_total: number;
    count: number;
};

type LowStockProduct = {
    id: number;
    sku: string;
    name: string;
    stock: number;
    min_stock: number;
    base_unit?: { id: number; name: string } | null;
};

type RecentSale = {
    id: number;
    invoice_number: string;
    sold_at: string;
    customer_name: string | null;
    payment_method: 'cash' | 'bank_transfer';
    status: 'completed' | 'voided';
    total: number;
    items_count: number;
};

type RecentCashTransaction = {
    id: number;
    code: string;
    type: 'in' | 'out';
    payment_method: 'cash' | 'bank_transfer';
    amount: number;
    status: 'posted' | 'voided';
    description: string;
    transacted_at: string;
    cash_category?: {
        id: number;
        name: string;
        affects_profit: boolean;
    } | null;
};

type Props = {
    canViewReports: boolean;
    todayDateLabel: string;
    todaySummary: PeriodSummary | null;
    expensePeriods: ExpensePeriodBucket[];
    monthlyExpenseCategories: ExpenseCategoryRow[];
    lowStockProducts: LowStockProduct[];
    recentSales: RecentSale[];
    recentCashTransactions: RecentCashTransaction[];
};

export default function Dashboard({
    canViewReports,
    todayDateLabel,
    todaySummary,
    expensePeriods,
    monthlyExpenseCategories,
    lowStockProducts,
    recentSales,
    recentCashTransactions,
}: Props) {
    const { auth } = usePage().props;
    const permissions = auth?.permissions ?? [];
    const canManageSales = permissions.includes('manage_sales');
    const maxCategoryExpense = Math.max(
        1,
        ...monthlyExpenseCategories.map((row) => row.total),
    );

    return (
        <>
            <Head title="Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Dashboard"
                    description={`Ringkasan operasional toko untuk ${todayDateLabel}.`}
                    icon={LayoutGrid}
                    tone="mint"
                    action={
                        <div className="flex flex-wrap items-center gap-2">
                            {canViewReports && (
                                <Button variant="outline" asChild>
                                    <Link href={reportsIndex()}>
                                        <BarChart3 className="size-4" />
                                        Buka Laporan
                                    </Link>
                                </Button>
                            )}
                            {canManageSales && (
                                <Button asChild>
                                    <Link href={salesCreate()}>
                                        <Plus className="size-4" />
                                        Catat Penjualan
                                    </Link>
                                </Button>
                            )}
                        </div>
                    }
                />

                {!canViewReports || !todaySummary ? (
                    <Card className="border-border/80 shadow-xs">
                        <CardHeader>
                            <CardTitle className="text-base">
                                Akses Ringkasan Laporan Dibatasi
                            </CardTitle>
                            <CardDescription>
                                Akun Anda belum memiliki hak akses Lihat
                                Laporan. Gunakan menu operasional di sebelah
                                kiri untuk melanjutkan pekerjaan.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <>
                        <section className="flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold text-foreground">
                                    Ringkasan Hari Ini
                                </h2>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {formatNumber(todaySummary.sales_count)}{' '}
                                    nota selesai hari ini
                                </span>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <StatCard
                                    label="Penjualan Hari Ini"
                                    value={formatRupiah(
                                        todaySummary.sales_total,
                                    )}
                                    hint={`HPP ${formatRupiah(todaySummary.sales_cost)}`}
                                    tone="mint"
                                />
                                <StatCard
                                    label="Pemasukan Hari Ini"
                                    value={formatRupiah(
                                        todaySummary.cash_in_total,
                                    )}
                                    hint="Total kas masuk"
                                    tone="sky"
                                />
                                <StatCard
                                    label="Pengeluaran Hari Ini"
                                    value={formatRupiah(
                                        todaySummary.cash_out_total,
                                    )}
                                    hint={`Operasional ${formatRupiah(todaySummary.operational_expense_total)}`}
                                    tone="rose"
                                />
                                <StatCard
                                    label="Keuntungan Hari Ini"
                                    value={formatRupiah(
                                        todaySummary.net_profit,
                                    )}
                                    hint={`Laba kotor ${formatRupiah(todaySummary.sales_gross_profit)}`}
                                    tone={
                                        todaySummary.net_profit >= 0
                                            ? 'mint'
                                            : 'rose'
                                    }
                                />
                            </div>
                        </section>

                        <section className="flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold text-foreground">
                                    Total Pengeluaran per Periode
                                </h2>
                                <span className="text-xs text-muted-foreground">
                                    Mencakup biaya operasional &amp; kulakan
                                    stok
                                </span>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {expensePeriods.map((bucket) => (
                                    <Card
                                        key={bucket.period_key}
                                        className="gap-3 border-border/80 py-4 shadow-xs"
                                    >
                                        <CardContent className="flex flex-col gap-3 px-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {bucket.label}
                                                </span>
                                                <Link
                                                    href={reportsIndex({
                                                        query: {
                                                            period: bucket.period_key,
                                                        },
                                                    })}
                                                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                                >
                                                    Detail
                                                    <ArrowRight className="size-3" />
                                                </Link>
                                            </div>

                                            <div className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                                                {formatRupiah(bucket.total)}
                                            </div>

                                            <div className="flex flex-col gap-1 border-t border-border/60 pt-2.5 text-xs text-muted-foreground tabular-nums">
                                                <div className="flex items-center justify-between">
                                                    <span>Operasional</span>
                                                    <span className="font-medium text-foreground">
                                                        {formatRupiah(
                                                            bucket.operational_total,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between">
                                                    <span>
                                                        Kulakan/Non-Laba
                                                    </span>
                                                    <span className="font-medium text-foreground">
                                                        {formatRupiah(
                                                            bucket.non_profit_total,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                                                    <span>
                                                        Tunai{' '}
                                                        {formatRupiah(
                                                            bucket.cash_total,
                                                        )}
                                                    </span>
                                                    <span>
                                                        Bank{' '}
                                                        {formatRupiah(
                                                            bucket.bank_transfer_total,
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </section>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <Card className="border-border/80 shadow-xs">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base">
                                        Kategori Pengeluaran Bulan Ini
                                    </CardTitle>
                                    <CardDescription>
                                        Distribusi pengeluaran kas tercatat
                                        berdasarkan kategori.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-3">
                                    {monthlyExpenseCategories.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-muted-foreground">
                                            Belum ada pengeluaran kas bulan ini.
                                        </p>
                                    ) : (
                                        monthlyExpenseCategories.map((row) => {
                                            const widthPercent = Math.max(
                                                6,
                                                Math.round(
                                                    (row.total /
                                                        maxCategoryExpense) *
                                                        100,
                                                ),
                                            );

                                            return (
                                                <div
                                                    key={row.category_id}
                                                    className="flex flex-col gap-1.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2 text-sm">
                                                        <div className="flex min-w-0 items-center gap-2">
                                                            <span className="truncate font-medium text-foreground">
                                                                {
                                                                    row.category_name
                                                                }
                                                            </span>
                                                            {!row.affects_profit && (
                                                                <Badge variant="amber">
                                                                    Non-Laba
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <span className="shrink-0 font-semibold text-foreground tabular-nums">
                                                            {formatRupiah(
                                                                row.total,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className={cn(
                                                                'h-full rounded-full',
                                                                row.affects_profit
                                                                    ? 'bg-pastel-rose-foreground/65'
                                                                    : 'bg-pastel-amber-foreground/70',
                                                            )}
                                                            style={{
                                                                width: `${widthPercent}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="border-border/80 shadow-xs">
                                <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <AlertTriangle className="size-4 text-pastel-amber-foreground" />
                                            Peringatan Stok Menipis
                                        </CardTitle>
                                        <CardDescription>
                                            Barang aktif dengan saldo di bawah
                                            atau sama dengan batas minimum.
                                        </CardDescription>
                                    </div>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={stockMovementsIndex()}>
                                            Mutasi
                                        </Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-2">
                                    {lowStockProducts.length === 0 ? (
                                        <p className="py-6 text-center text-sm text-muted-foreground">
                                            Semua stok barang dalam kondisi
                                            aman.
                                        </p>
                                    ) : (
                                        lowStockProducts.map((product) => {
                                            const unitName =
                                                product.base_unit?.name ??
                                                'Pcs';

                                            return (
                                                <div
                                                    key={product.id}
                                                    className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/20 px-3.5 py-2.5 text-sm"
                                                >
                                                    <div className="flex min-w-0 flex-col">
                                                        <span className="truncate font-medium text-foreground">
                                                            {product.name}
                                                        </span>
                                                        <span className="font-mono text-[11px] text-muted-foreground">
                                                            {product.sku}
                                                        </span>
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                                                        <Badge
                                                            variant={
                                                                product.stock ===
                                                                0
                                                                    ? 'rose'
                                                                    : 'amber'
                                                            }
                                                        >
                                                            {formatNumber(
                                                                product.stock,
                                                            )}{' '}
                                                            {unitName}
                                                        </Badge>
                                                        <span className="text-xs text-muted-foreground">
                                                            min{' '}
                                                            {formatNumber(
                                                                product.min_stock,
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <Card className="gap-0 border-border/80 py-0 shadow-xs">
                                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <ShoppingCart className="size-4 text-muted-foreground" />
                                            Penjualan Terbaru
                                        </CardTitle>
                                    </div>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={reportsIndex()}>Semua</Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="divide-y divide-border/60 p-0">
                                    {recentSales.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                                            Belum ada transaksi penjualan.
                                        </p>
                                    ) : (
                                        recentSales.map((sale) => {
                                            const isVoided =
                                                sale.status === 'voided';
                                            const isCash =
                                                sale.payment_method === 'cash';

                                            return (
                                                <Link
                                                    key={sale.id}
                                                    href={salesShow(sale.id)}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-muted/30"
                                                >
                                                    <div className="flex min-w-0 flex-col gap-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono text-xs font-semibold text-foreground">
                                                                {
                                                                    sale.invoice_number
                                                                }
                                                            </span>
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
                                                                    : 'Transfer'}
                                                            </Badge>
                                                        </div>
                                                        <span className="truncate text-xs text-muted-foreground">
                                                            {sale.customer_name ||
                                                                'Umum'}{' '}
                                                            •{' '}
                                                            {formatDateTimeWib(
                                                                sale.sold_at,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums">
                                                        <span
                                                            className={cn(
                                                                'font-semibold text-foreground',
                                                                isVoided &&
                                                                    'line-through opacity-70',
                                                            )}
                                                        >
                                                            {formatRupiah(
                                                                sale.total,
                                                            )}
                                                        </span>
                                                        {isVoided && (
                                                            <Badge variant="rose">
                                                                Void
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </Link>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="gap-0 border-border/80 py-0 shadow-xs">
                                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <Wallet className="size-4 text-muted-foreground" />
                                            Arus Kas Terbaru
                                        </CardTitle>
                                    </div>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={cashTransactionsIndex()}>
                                            Buka Kas
                                        </Link>
                                    </Button>
                                </CardHeader>
                                <CardContent className="divide-y divide-border/60 p-0">
                                    {recentCashTransactions.length === 0 ? (
                                        <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                                            Belum ada catatan arus kas.
                                        </p>
                                    ) : (
                                        recentCashTransactions.map((tx) => {
                                            const isIn = tx.type === 'in';
                                            const isVoided =
                                                tx.status === 'voided';

                                            return (
                                                <div
                                                    key={tx.id}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                                                >
                                                    <div className="flex min-w-0 flex-col gap-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <Badge
                                                                variant={
                                                                    isIn
                                                                        ? 'mint'
                                                                        : 'rose'
                                                                }
                                                            >
                                                                {isIn ? (
                                                                    <ArrowDownRight className="size-3" />
                                                                ) : (
                                                                    <ArrowUpRight className="size-3" />
                                                                )}
                                                                {tx
                                                                    .cash_category
                                                                    ?.name ??
                                                                    (isIn
                                                                        ? 'Masuk'
                                                                        : 'Keluar')}
                                                            </Badge>
                                                        </div>
                                                        <span className="truncate text-xs text-muted-foreground">
                                                            {tx.description}
                                                        </span>
                                                    </div>
                                                    <span
                                                        className={cn(
                                                            'shrink-0 font-semibold tabular-nums',
                                                            isVoided
                                                                ? 'text-muted-foreground line-through'
                                                                : isIn
                                                                  ? 'text-pastel-mint-foreground'
                                                                  : 'text-pastel-rose-foreground',
                                                        )}
                                                    >
                                                        {isIn ? '+' : '-'}
                                                        {formatRupiah(
                                                            tx.amount,
                                                        )}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
