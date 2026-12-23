import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    Banknote,
    BarChart3,
    Building2,
    Calendar,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { index } from '@/routes/reports';
import { show as salesShow } from '@/routes/sales';

type PeriodKey = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

type PeriodOption = {
    value: PeriodKey;
    label: string;
};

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

type ExpenseCategoryRow = {
    category_id: number;
    category_name: string;
    affects_profit: boolean;
    total: number;
    cash_total: number;
    bank_transfer_total: number;
    count: number;
};

type StockSummary = {
    in_count: number;
    in_qty: number;
    out_count: number;
    out_qty: number;
    adjustment_count: number;
    adjustment_qty: number;
    void_reversal_count: number;
    void_reversal_qty: number;
};

type SaleRow = {
    id: number;
    invoice_number: string;
    sold_at: string;
    customer_name: string | null;
    payment_method: 'cash' | 'bank_transfer';
    status: 'completed' | 'voided';
    total: number;
    gross_profit: number;
    items_count: number;
    created_by?: { id: number; name: string } | null;
};

type CashRow = {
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
    created_by?: { id: number; name: string } | null;
};

type StockRow = {
    id: number;
    type: 'in' | 'out' | 'adjustment' | 'void_reversal';
    input_unit_name: string;
    input_quantity: number;
    conversion_factor: number;
    quantity_delta: number;
    stock_after: number;
    notes: string | null;
    occurred_at: string;
    product?: {
        id: number;
        sku: string;
        name: string;
        base_unit?: { id: number; name: string } | null;
    } | null;
    created_by?: { id: number; name: string } | null;
};

type Props = {
    filters: {
        period: PeriodKey;
        date: string;
        start_date: string;
        end_date: string;
    };
    periodMeta: {
        label: string;
        start_date: string;
        end_date: string;
    };
    periods: PeriodOption[];
    summary: PeriodSummary;
    expenseBreakdown: ExpenseCategoryRow[];
    stockSummary: StockSummary;
    sales: SaleRow[];
    cashTransactions: CashRow[];
    stockMovements: StockRow[];
};

function stockTypeBadge(
    type: StockRow['type'],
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

function stockTypeLabel(type: StockRow['type']): string {
    switch (type) {
        case 'in':
            return 'Masuk';
        case 'out':
            return 'Keluar';
        case 'adjustment':
            return 'Penyesuaian';
        case 'void_reversal':
            return 'Void Reversal';
    }
}

export default function ReportsIndex({
    filters,
    periodMeta,
    periods,
    summary,
    expenseBreakdown,
    stockSummary,
    sales,
    cashTransactions,
    stockMovements,
}: Props) {
    const [period, setPeriod] = useState<PeriodKey>(filters.period);
    const [date, setDate] = useState(filters.date);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const [activeTab, setActiveTab] = useState<'sales' | 'cash' | 'stock'>(
        'sales',
    );

    function applyFilter(nextPeriod: PeriodKey): void {
        const query =
            nextPeriod === 'custom'
                ? {
                      period: nextPeriod,
                      start_date: startDate,
                      end_date: endDate,
                  }
                : {
                      period: nextPeriod,
                      date,
                  };

        router.get(index.url(), query, {
            preserveState: true,
            preserveScroll: true,
        });
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        applyFilter(period);
    }

    function handleSelectPeriod(nextPeriod: PeriodKey): void {
        setPeriod(nextPeriod);
        applyFilter(nextPeriod);
    }

    return (
        <>
            <Head title="Laporan & Rekap Periode" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Laporan & Rekap Periode"
                    description={`${periodMeta.label} (${periodMeta.start_date} s/d ${periodMeta.end_date} WIB). Transaksi void tidak dihitung dalam total keuangan.`}
                    icon={BarChart3}
                    tone="sky"
                />

                <Card className="border-border/80 py-4 shadow-xs">
                    <CardContent className="flex flex-col gap-4 px-5">
                        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-muted/50 p-1 sm:w-fit">
                            {periods.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() =>
                                        handleSelectPeriod(option.value)
                                    }
                                    className={cn(
                                        'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                        period === option.value
                                            ? 'bg-card text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-wrap items-end gap-3"
                        >
                            {period === 'custom' ? (
                                <>
                                    <div className="flex flex-col gap-1.5">
                                        <Label
                                            htmlFor="report-start"
                                            className="text-xs text-muted-foreground"
                                        >
                                            Tanggal Awal
                                        </Label>
                                        <Input
                                            id="report-start"
                                            type="date"
                                            value={startDate}
                                            onChange={(e) =>
                                                setStartDate(e.target.value)
                                            }
                                            className="w-44 tabular-nums"
                                            required
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <Label
                                            htmlFor="report-end"
                                            className="text-xs text-muted-foreground"
                                        >
                                            Tanggal Akhir
                                        </Label>
                                        <Input
                                            id="report-end"
                                            type="date"
                                            value={endDate}
                                            onChange={(e) =>
                                                setEndDate(e.target.value)
                                            }
                                            className="w-44 tabular-nums"
                                            required
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col gap-1.5">
                                    <Label
                                        htmlFor="report-date"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Tanggal Acuan (WIB)
                                    </Label>
                                    <Input
                                        id="report-date"
                                        type="date"
                                        value={date}
                                        onChange={(e) =>
                                            setDate(e.target.value)
                                        }
                                        className="w-44 tabular-nums"
                                        required
                                    />
                                </div>
                            )}

                            <Button type="submit">
                                <Calendar className="size-4" />
                                Terapkan
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Total Penjualan"
                        value={formatRupiah(summary.sales_total)}
                        hint={`${formatNumber(summary.sales_count)} nota`}
                        tone="mint"
                    />
                    <StatCard
                        label="Total Pemasukan"
                        value={formatRupiah(summary.cash_in_total)}
                        hint="Penjualan + kas masuk lain"
                        tone="sky"
                    />
                    <StatCard
                        label="Total Pengeluaran"
                        value={formatRupiah(summary.cash_out_total)}
                        hint="Operasional + kulakan"
                        tone="rose"
                    />
                    <StatCard
                        label="Keuntungan Bersih"
                        value={formatRupiah(summary.net_profit)}
                        hint={`Arus kas ${formatRupiah(summary.net_cash_flow)}`}
                        tone={summary.net_profit >= 0 ? 'mint' : 'rose'}
                    />
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Komposisi Laba &amp; Arus Kas
                            </CardTitle>
                            <CardDescription>
                                Kulakan stok (non-laba) dihitung di pengeluaran
                                kas, bukan sebagai pengurang laba operasional.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2.5 text-sm tabular-nums">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">
                                    Laba Kotor Penjualan (Omzet − HPP)
                                </span>
                                <span className="font-medium text-foreground">
                                    {formatRupiah(summary.sales_gross_profit)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">
                                    Pemasukan Lain (Masuk Laba)
                                </span>
                                <span className="font-medium text-pastel-mint-foreground">
                                    +{formatRupiah(summary.other_profit_income)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">
                                    Biaya Operasional (Potong Laba)
                                </span>
                                <span className="font-medium text-pastel-rose-foreground">
                                    -
                                    {formatRupiah(
                                        summary.operational_expense_total,
                                    )}
                                </span>
                            </div>
                            <div className="flex items-center justify-between border-t border-border/70 pt-2.5 font-semibold">
                                <span>Keuntungan Bersih</span>
                                <span
                                    className={
                                        summary.net_profit >= 0
                                            ? 'text-pastel-mint-foreground'
                                            : 'text-pastel-rose-foreground'
                                    }
                                >
                                    {formatRupiah(summary.net_profit)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                                <span>Kulakan / Pengeluaran Non-Laba</span>
                                <span className="font-medium text-foreground">
                                    {formatRupiah(
                                        summary.non_profit_expense_total,
                                    )}
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Arus Kas Bersih (Masuk − Keluar)</span>
                                <span className="font-medium text-foreground">
                                    {formatRupiah(summary.net_cash_flow)}
                                </span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Breakdown Metode Pembayaran
                            </CardTitle>
                            <CardDescription>
                                Pemisahan kas fisik tunai dan mutasi rekening
                                transfer bank.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-3 sm:grid-cols-2">
                            <div className="flex flex-col gap-2 rounded-xl border border-pastel-mint-border/80 bg-pastel-mint/20 p-4 text-sm tabular-nums">
                                <div className="flex items-center gap-2 font-semibold text-pastel-mint-foreground">
                                    <Banknote className="size-4" />
                                    Tunai
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">
                                        Kas Masuk
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatRupiah(summary.cash_in_cash)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">
                                        Kas Keluar
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatRupiah(summary.cash_out_cash)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t border-pastel-mint-border/60 pt-2 text-xs font-semibold">
                                    <span>Selisih Tunai</span>
                                    <span>
                                        {formatRupiah(
                                            summary.cash_in_cash -
                                                summary.cash_out_cash,
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 rounded-xl border border-pastel-sky-border/80 bg-pastel-sky/20 p-4 text-sm tabular-nums">
                                <div className="flex items-center gap-2 font-semibold text-pastel-sky-foreground">
                                    <Building2 className="size-4" />
                                    Transfer Bank
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">
                                        Masuk
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatRupiah(
                                            summary.cash_in_bank_transfer,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">
                                        Keluar
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatRupiah(
                                            summary.cash_out_bank_transfer,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t border-pastel-sky-border/60 pt-2 text-xs font-semibold">
                                    <span>Selisih Bank</span>
                                    <span>
                                        {formatRupiah(
                                            summary.cash_in_bank_transfer -
                                                summary.cash_out_bank_transfer,
                                        )}
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <CardHeader className="border-b border-border/70 px-5 py-4">
                        <CardTitle className="text-base">
                            Rincian Pengeluaran per Kategori
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">Kategori</th>
                                        <th className="px-5 py-3">Dampak</th>
                                        <th className="px-5 py-3 text-right">
                                            Transaksi
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Tunai
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Transfer Bank
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Total
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {expenseBreakdown.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-5 py-10 text-center text-muted-foreground"
                                            >
                                                Tidak ada pengeluaran kas pada
                                                periode ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        expenseBreakdown.map((row) => (
                                            <tr key={row.category_id}>
                                                <td className="px-5 py-3.5 font-medium text-foreground">
                                                    {row.category_name}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            row.affects_profit
                                                                ? 'rose'
                                                                : 'amber'
                                                        }
                                                    >
                                                        {row.affects_profit
                                                            ? 'Operasional'
                                                            : 'Non-Laba'}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-muted-foreground tabular-nums">
                                                    {formatNumber(row.count)}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        row.cash_total,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        row.bank_transfer_total,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-semibold text-pastel-rose-foreground tabular-nums">
                                                    {formatRupiah(row.total)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
                        <span className="text-sm font-semibold text-foreground">
                            Detail Aktivitas Periode
                        </span>

                        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/70 bg-muted/50 p-1">
                            {(
                                [
                                    {
                                        key: 'sales',
                                        label: `Penjualan (${sales.length})`,
                                    },
                                    {
                                        key: 'cash',
                                        label: `Arus Kas (${cashTransactions.length})`,
                                    },
                                    {
                                        key: 'stock',
                                        label: `Mutasi Stok (${stockMovements.length})`,
                                    },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    className={cn(
                                        'rounded-md px-3 py-1 text-xs font-medium tabular-nums transition-colors',
                                        activeTab === tab.key
                                            ? 'bg-card text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <CardContent className="p-0">
                        {activeTab === 'sales' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            <th className="px-5 py-3">
                                                No. Nota
                                            </th>
                                            <th className="px-5 py-3">
                                                Waktu (WIB)
                                            </th>
                                            <th className="px-5 py-3">
                                                Pelanggan
                                            </th>
                                            <th className="px-5 py-3">
                                                Pembayaran
                                            </th>
                                            <th className="px-5 py-3 text-right">
                                                Total
                                            </th>
                                            <th className="px-5 py-3 text-right">
                                                Laba Kotor
                                            </th>
                                            <th className="px-5 py-3">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {sales.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-10 text-center text-muted-foreground"
                                                >
                                                    Tidak ada penjualan pada
                                                    periode ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            sales.map((sale) => (
                                                <tr key={sale.id}>
                                                    <td className="px-5 py-3.5 whitespace-nowrap">
                                                        <Link
                                                            href={salesShow(
                                                                sale.id,
                                                            )}
                                                            className="font-mono text-xs font-semibold text-foreground hover:text-primary hover:underline"
                                                        >
                                                            {
                                                                sale.invoice_number
                                                            }
                                                        </Link>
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
                                                                sale.payment_method ===
                                                                'cash'
                                                                    ? 'mint'
                                                                    : 'sky'
                                                            }
                                                        >
                                                            {sale.payment_method ===
                                                            'cash'
                                                                ? 'Tunai'
                                                                : 'Transfer Bank'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right font-semibold text-foreground tabular-nums">
                                                        {formatRupiah(
                                                            sale.total,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right text-pastel-mint-foreground tabular-nums">
                                                        {formatRupiah(
                                                            sale.gross_profit,
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                sale.status ===
                                                                'voided'
                                                                    ? 'rose'
                                                                    : 'mint'
                                                            }
                                                        >
                                                            {sale.status ===
                                                            'voided'
                                                                ? 'Void'
                                                                : 'Selesai'}
                                                        </Badge>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {activeTab === 'cash' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Kode</th>
                                            <th className="px-5 py-3">
                                                Waktu (WIB)
                                            </th>
                                            <th className="px-5 py-3">Jenis</th>
                                            <th className="px-5 py-3">
                                                Kategori
                                            </th>
                                            <th className="px-5 py-3">
                                                Keterangan
                                            </th>
                                            <th className="px-5 py-3 text-right">
                                                Nominal
                                            </th>
                                            <th className="px-5 py-3">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {cashTransactions.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-10 text-center text-muted-foreground"
                                                >
                                                    Tidak ada arus kas pada
                                                    periode ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            cashTransactions.map((tx) => {
                                                const isIn = tx.type === 'in';
                                                const isVoided =
                                                    tx.status === 'voided';

                                                return (
                                                    <tr key={tx.id}>
                                                        <td className="px-5 py-3.5 font-mono text-xs font-semibold whitespace-nowrap text-foreground">
                                                            {tx.code}
                                                        </td>
                                                        <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                                                            {formatDateTimeWib(
                                                                tx.transacted_at,
                                                            )}
                                                        </td>
                                                        <td className="px-5 py-3.5">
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
                                                                {isIn
                                                                    ? 'Masuk'
                                                                    : 'Keluar'}
                                                            </Badge>
                                                        </td>
                                                        <td className="px-5 py-3.5 text-foreground">
                                                            {tx.cash_category
                                                                ?.name ?? '-'}
                                                        </td>
                                                        <td className="max-w-xs truncate px-5 py-3.5 text-muted-foreground">
                                                            {tx.description}
                                                        </td>
                                                        <td
                                                            className={cn(
                                                                'px-5 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums',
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
                                                                    ? 'Void'
                                                                    : 'Tercatat'}
                                                            </Badge>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {activeTab === 'stock' && (
                            <div className="flex flex-col">
                                <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/20 px-5 py-3 text-xs tabular-nums">
                                    <Badge variant="mint">
                                        Masuk: +
                                        {formatNumber(stockSummary.in_qty)} (
                                        {stockSummary.in_count})
                                    </Badge>
                                    <Badge variant="rose">
                                        Keluar:{' '}
                                        {formatNumber(stockSummary.out_qty)} (
                                        {stockSummary.out_count})
                                    </Badge>
                                    <Badge variant="amber">
                                        Penyesuaian:{' '}
                                        {formatNumber(
                                            stockSummary.adjustment_qty,
                                        )}{' '}
                                        ({stockSummary.adjustment_count})
                                    </Badge>
                                    <Badge variant="lavender">
                                        Void: +
                                        {formatNumber(
                                            stockSummary.void_reversal_qty,
                                        )}{' '}
                                        ({stockSummary.void_reversal_count})
                                    </Badge>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                                <th className="px-5 py-3">
                                                    Waktu (WIB)
                                                </th>
                                                <th className="px-5 py-3">
                                                    Barang
                                                </th>
                                                <th className="px-5 py-3">
                                                    Jenis
                                                </th>
                                                <th className="px-5 py-3 text-right">
                                                    Perubahan
                                                </th>
                                                <th className="px-5 py-3 text-right">
                                                    Saldo Akhir
                                                </th>
                                                <th className="px-5 py-3">
                                                    Catatan
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/60">
                                            {stockMovements.length === 0 ? (
                                                <tr>
                                                    <td
                                                        colSpan={6}
                                                        className="px-5 py-10 text-center text-muted-foreground"
                                                    >
                                                        Tidak ada mutasi stok
                                                        pada periode ini.
                                                    </td>
                                                </tr>
                                            ) : (
                                                stockMovements.map((move) => {
                                                    const baseUnit =
                                                        move.product?.base_unit
                                                            ?.name ?? 'Pcs';

                                                    return (
                                                        <tr key={move.id}>
                                                            <td className="px-5 py-3.5 whitespace-nowrap text-muted-foreground tabular-nums">
                                                                {formatDateTimeWib(
                                                                    move.occurred_at,
                                                                )}
                                                            </td>
                                                            <td className="px-5 py-3.5 font-medium text-foreground">
                                                                {move.product
                                                                    ?.name ??
                                                                    '-'}
                                                            </td>
                                                            <td className="px-5 py-3.5">
                                                                <Badge
                                                                    variant={stockTypeBadge(
                                                                        move.type,
                                                                    )}
                                                                >
                                                                    {stockTypeLabel(
                                                                        move.type,
                                                                    )}
                                                                </Badge>
                                                            </td>
                                                            <td
                                                                className={cn(
                                                                    'px-5 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums',
                                                                    move.quantity_delta >=
                                                                        0
                                                                        ? 'text-pastel-mint-foreground'
                                                                        : 'text-pastel-rose-foreground',
                                                                )}
                                                            >
                                                                {move.quantity_delta >
                                                                0
                                                                    ? '+'
                                                                    : ''}
                                                                {formatNumber(
                                                                    move.quantity_delta,
                                                                )}{' '}
                                                                {baseUnit}
                                                            </td>
                                                            <td className="px-5 py-3.5 text-right whitespace-nowrap text-foreground tabular-nums">
                                                                {formatNumber(
                                                                    move.stock_after,
                                                                )}{' '}
                                                                {baseUnit}
                                                            </td>
                                                            <td className="max-w-xs truncate px-5 py-3.5 text-muted-foreground">
                                                                {move.notes ||
                                                                    '-'}
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

ReportsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Laporan',
            href: index(),
        },
    ],
};
