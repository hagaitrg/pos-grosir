import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Banknote,
    Building2,
    Calendar,
    CheckCircle2,
    ClipboardCheck,
    Lock,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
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
import { Spinner } from '@/components/ui/spinner';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { index, store } from '@/routes/reconciliations';

type ReconciliationStatusValue = 'balanced' | 'over' | 'short';

type ReconciliationRecord = {
    id: number;
    business_date: string;
    opening_cash: number;
    expected_cash_in: number;
    expected_cash_out: number;
    expected_closing_cash: number;
    actual_closing_cash: number;
    cash_difference: number;
    bank_in: number;
    bank_out: number;
    status: ReconciliationStatusValue;
    notes: string | null;
    closed_at: string;
    closed_by?: { id: number; name: string } | null;
};

type CashBalancePreview = {
    business_date: string;
    is_closed: boolean;
    suggested_opening_cash: number;
    opening_cash: number;
    expected_cash_in: number;
    expected_cash_out: number;
    expected_closing_cash: number;
    bank_in: number;
    bank_out: number;
    bank_net: number;
    sales_count: number;
    sales_total: number;
    sales_cash: number;
    sales_bank_transfer: number;
    voided_sales_count: number;
    reconciliation: ReconciliationRecord | null;
};

type StockBalanceRow = {
    product_id: number;
    sku: string;
    name: string;
    base_unit_name: string;
    opening_stock: number;
    stock_in: number;
    stock_out: number;
    stock_adjustment: number;
    void_reversal: number;
    expected_closing_stock: number;
    current_stock: number;
    ledger_total: number;
    is_synced: boolean;
};

type Props = {
    selectedDate: string;
    preview: CashBalancePreview;
    stockRows: StockBalanceRow[];
    history: ReconciliationRecord[];
};

function statusBadgeVariant(
    status: ReconciliationStatusValue,
): 'mint' | 'amber' | 'rose' {
    switch (status) {
        case 'balanced':
            return 'mint';
        case 'over':
            return 'amber';
        case 'short':
            return 'rose';
    }
}

function statusLabel(status: ReconciliationStatusValue): string {
    switch (status) {
        case 'balanced':
            return 'Balance';
        case 'over':
            return 'Lebih';
        case 'short':
            return 'Kurang';
    }
}

export default function ReconciliationsIndex({
    selectedDate,
    preview,
    stockRows,
    history,
}: Props) {
    const [dateInput, setDateInput] = useState(selectedDate);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const form = useForm({
        business_date: preview.business_date,
        opening_cash: String(preview.opening_cash),
        actual_closing_cash: String(preview.expected_closing_cash),
        notes: '',
    });

    const parsedOpeningCash = Number.parseInt(form.data.opening_cash, 10);
    const openingCash =
        Number.isNaN(parsedOpeningCash) || parsedOpeningCash < 0
            ? 0
            : parsedOpeningCash;

    const liveExpectedClosing =
        openingCash + preview.expected_cash_in - preview.expected_cash_out;

    const parsedActualCash = Number.parseInt(form.data.actual_closing_cash, 10);
    const actualCash =
        Number.isNaN(parsedActualCash) || parsedActualCash < 0
            ? 0
            : parsedActualCash;

    const liveDifference = actualCash - liveExpectedClosing;
    const liveStatus: ReconciliationStatusValue =
        liveDifference > 0 ? 'over' : liveDifference < 0 ? 'short' : 'balanced';

    const closedRecord = preview.reconciliation;
    const stockMismatchCount = stockRows.filter((row) => !row.is_synced).length;

    function handleDateSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        router.get(
            index.url(),
            { date: dateInput },
            { preserveState: false, preserveScroll: true },
        );
    }

    function handleCloseDayConfirm(): void {
        form.transform((current) => ({
            business_date: current.business_date,
            opening_cash: Math.max(
                0,
                Number.parseInt(current.opening_cash, 10) || 0,
            ),
            actual_closing_cash: Math.max(
                0,
                Number.parseInt(current.actual_closing_cash, 10) || 0,
            ),
            notes: current.notes.trim() || null,
        }));

        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => setConfirmOpen(false),
            onError: () => setConfirmOpen(false),
        });
    }

    return (
        <>
            <Head title="Tutup Buku & Rekonsiliasi Harian" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Tutup Buku & Rekonsiliasi Harian"
                    description="Cocokkan saldo stok dan hitung fisik kas tunai laci di akhir hari (WIB). Mutasi transfer bank dipisahkan agar kas fisik tetap akurat."
                    icon={ClipboardCheck}
                    tone="lavender"
                    action={
                        <form
                            onSubmit={handleDateSubmit}
                            className="flex items-center gap-2"
                        >
                            <Input
                                type="date"
                                value={dateInput}
                                onChange={(e) => setDateInput(e.target.value)}
                                className="w-40 bg-card tabular-nums"
                                required
                            />
                            <Button type="submit" variant="outline">
                                <Calendar className="size-4" />
                                Cek Tanggal
                            </Button>
                        </form>
                    }
                />

                {preview.is_closed && closedRecord && (
                    <Card
                        className={cn(
                            'py-0 shadow-xs',
                            closedRecord.status === 'balanced'
                                ? 'border-pastel-mint-border bg-pastel-mint/30'
                                : closedRecord.status === 'over'
                                  ? 'border-pastel-amber-border bg-pastel-amber/30'
                                  : 'border-pastel-rose-border bg-pastel-rose/30',
                        )}
                    >
                        <CardContent className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 text-sm">
                            <div className="flex items-start gap-3">
                                <Lock className="mt-0.5 size-5 shrink-0 text-foreground" />
                                <div className="flex flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold text-foreground">
                                            Tanggal {closedRecord.business_date}{' '}
                                            sudah tutup buku
                                        </span>
                                        <Badge
                                            variant={statusBadgeVariant(
                                                closedRecord.status,
                                            )}
                                        >
                                            {statusLabel(closedRecord.status)}
                                        </Badge>
                                    </div>
                                    <span className="text-muted-foreground">
                                        Ditutup oleh{' '}
                                        <span className="font-medium text-foreground">
                                            {closedRecord.closed_by?.name ??
                                                '-'}
                                        </span>{' '}
                                        pada{' '}
                                        {formatDateTimeWib(
                                            closedRecord.closed_at,
                                        )}
                                        . Kas fisik:{' '}
                                        <span className="font-medium text-foreground tabular-nums">
                                            {formatRupiah(
                                                closedRecord.actual_closing_cash,
                                            )}
                                        </span>{' '}
                                        vs seharusnya{' '}
                                        <span className="font-medium text-foreground tabular-nums">
                                            {formatRupiah(
                                                closedRecord.expected_closing_cash,
                                            )}
                                        </span>{' '}
                                        (selisih{' '}
                                        <span className="font-semibold text-foreground tabular-nums">
                                            {closedRecord.cash_difference > 0
                                                ? '+'
                                                : ''}
                                            {formatRupiah(
                                                closedRecord.cash_difference,
                                            )}
                                        </span>
                                        ).
                                    </span>
                                    {closedRecord.notes && (
                                        <span className="text-xs text-muted-foreground">
                                            Catatan: {closedRecord.notes}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Kas Tunai Seharusnya"
                        value={formatRupiah(
                            preview.is_closed && closedRecord
                                ? closedRecord.expected_closing_cash
                                : liveExpectedClosing,
                        )}
                        hint="Saldo fisik laci"
                        tone="mint"
                    />
                    <StatCard
                        label="Kas Masuk Tunai"
                        value={formatRupiah(preview.expected_cash_in)}
                        hint={`Keluar ${formatRupiah(preview.expected_cash_out)}`}
                        tone="sky"
                    />
                    <StatCard
                        label="Mutasi Transfer Bank"
                        value={formatRupiah(preview.bank_net)}
                        hint={`Masuk ${formatRupiah(preview.bank_in)}`}
                        tone="lavender"
                    />
                    <StatCard
                        label="Status Tanggal"
                        value={
                            preview.is_closed && closedRecord
                                ? statusLabel(closedRecord.status)
                                : 'Terbuka'
                        }
                        hint={preview.business_date}
                        tone={
                            preview.is_closed && closedRecord
                                ? statusBadgeVariant(closedRecord.status)
                                : 'amber'
                        }
                    />
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Banknote className="size-4 text-pastel-mint-foreground" />
                                Balance Kas Fisik Laci Tunai
                            </CardTitle>
                            <CardDescription>
                                Rumus: Kas Awal + Masuk Tunai − Keluar Tunai =
                                Kas Seharusnya.
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm tabular-nums">
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        Kas Awal Laci
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatRupiah(
                                            preview.is_closed && closedRecord
                                                ? closedRecord.opening_cash
                                                : openingCash,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        (+) Kas Masuk Tunai
                                    </span>
                                    <span className="font-medium text-pastel-mint-foreground">
                                        +
                                        {formatRupiah(preview.expected_cash_in)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        (−) Kas Keluar Tunai
                                    </span>
                                    <span className="font-medium text-pastel-rose-foreground">
                                        −
                                        {formatRupiah(
                                            preview.expected_cash_out,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t border-border/70 pt-2 font-semibold text-foreground">
                                    <span>Kas Seharusnya</span>
                                    <span>
                                        {formatRupiah(
                                            preview.is_closed && closedRecord
                                                ? closedRecord.expected_closing_cash
                                                : liveExpectedClosing,
                                        )}
                                    </span>
                                </div>
                            </div>

                            {preview.is_closed && closedRecord ? (
                                <div className="flex items-center justify-between rounded-xl border border-border/80 bg-card p-4 text-sm tabular-nums">
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-xs text-muted-foreground">
                                            Kas Fisik Aktual Tercatat
                                        </span>
                                        <span className="text-lg font-semibold text-foreground">
                                            {formatRupiah(
                                                closedRecord.actual_closing_cash,
                                            )}
                                        </span>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <Badge
                                            variant={statusBadgeVariant(
                                                closedRecord.status,
                                            )}
                                        >
                                            {statusLabel(closedRecord.status)}
                                        </Badge>
                                        <span className="text-xs text-muted-foreground">
                                            Selisih:{' '}
                                            {closedRecord.cash_difference > 0
                                                ? '+'
                                                : ''}
                                            {formatRupiah(
                                                closedRecord.cash_difference,
                                            )}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-4">
                                    <InputError
                                        message={form.errors.business_date}
                                    />

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="flex flex-col gap-2">
                                            <Label htmlFor="opening-cash">
                                                Kas Awal Laci (Rp)
                                            </Label>
                                            <Input
                                                id="opening-cash"
                                                type="number"
                                                min={0}
                                                step={1}
                                                value={form.data.opening_cash}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'opening_cash',
                                                        e.target.value,
                                                    )
                                                }
                                                className="tabular-nums"
                                                required
                                            />
                                            {preview.suggested_opening_cash >
                                                0 && (
                                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                                    Dari tutup buku sebelumnya:{' '}
                                                    {formatRupiah(
                                                        preview.suggested_opening_cash,
                                                    )}
                                                </span>
                                            )}
                                            <InputError
                                                message={
                                                    form.errors.opening_cash
                                                }
                                            />
                                        </div>

                                        <div className="flex flex-col gap-2">
                                            <Label htmlFor="actual-cash">
                                                Hitung Fisik Laci (Rp)
                                            </Label>
                                            <Input
                                                id="actual-cash"
                                                type="number"
                                                min={0}
                                                step={1}
                                                value={
                                                    form.data
                                                        .actual_closing_cash
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'actual_closing_cash',
                                                        e.target.value,
                                                    )
                                                }
                                                className="tabular-nums"
                                                required
                                            />
                                            <InputError
                                                message={
                                                    form.errors
                                                        .actual_closing_cash
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <Label htmlFor="reconciliation-notes">
                                            Catatan Tutup Buku{' '}
                                            <span className="font-normal text-muted-foreground">
                                                (opsional)
                                            </span>
                                        </Label>
                                        <Input
                                            id="reconciliation-notes"
                                            value={form.data.notes}
                                            onChange={(e) =>
                                                form.setData(
                                                    'notes',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Selisih Rp 2.000 karena kembalian koin"
                                        />
                                        <InputError
                                            message={form.errors.notes}
                                        />
                                    </div>

                                    <div
                                        className={cn(
                                            'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm tabular-nums',
                                            liveStatus === 'balanced'
                                                ? 'border-pastel-mint-border bg-pastel-mint/30 text-pastel-mint-foreground'
                                                : liveStatus === 'over'
                                                  ? 'border-pastel-amber-border bg-pastel-amber/30 text-pastel-amber-foreground'
                                                  : 'border-pastel-rose-border bg-pastel-rose/30 text-pastel-rose-foreground',
                                        )}
                                    >
                                        <span className="font-medium">
                                            Prakiraan Status:{' '}
                                            {statusLabel(liveStatus)}
                                        </span>
                                        <span className="font-semibold">
                                            Selisih:{' '}
                                            {liveDifference > 0 ? '+' : ''}
                                            {formatRupiah(liveDifference)}
                                        </span>
                                    </div>

                                    <Button
                                        type="button"
                                        onClick={() => setConfirmOpen(true)}
                                        disabled={form.processing}
                                    >
                                        <Lock className="size-4" />
                                        Tutup Buku Tanggal{' '}
                                        {preview.business_date}
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Building2 className="size-4 text-pastel-sky-foreground" />
                                Rekap Transfer Bank &amp; Penjualan
                            </CardTitle>
                            <CardDescription>
                                Dicatat terpisah dan tidak memengaruhi hitungan
                                uang tunai fisik di laci.
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="flex flex-col gap-4 text-sm tabular-nums">
                            <div className="flex flex-col gap-2 rounded-xl border border-pastel-sky-border/80 bg-pastel-sky/20 p-4">
                                <div className="font-semibold text-pastel-sky-foreground">
                                    Arus Rekening Transfer Bank
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        Uang Masuk Bank
                                    </span>
                                    <span className="font-medium text-pastel-mint-foreground">
                                        +{formatRupiah(preview.bank_in)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        Uang Keluar Bank
                                    </span>
                                    <span className="font-medium text-pastel-rose-foreground">
                                        −{formatRupiah(preview.bank_out)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-t border-pastel-sky-border/60 pt-2 font-semibold text-foreground">
                                    <span>Mutasi Bersih Bank</span>
                                    <span>
                                        {formatRupiah(preview.bank_net)}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/20 p-4">
                                <div className="font-semibold text-foreground">
                                    Ringkasan Penjualan Tanggal Ini
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        Nota Selesai
                                    </span>
                                    <span className="font-medium text-foreground">
                                        {formatNumber(preview.sales_count)} nota
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">
                                        Total Omzet Selesai
                                    </span>
                                    <span className="font-semibold text-foreground">
                                        {formatRupiah(preview.sales_total)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Penjualan Tunai</span>
                                    <span>
                                        {formatRupiah(preview.sales_cash)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Penjualan Transfer Bank</span>
                                    <span>
                                        {formatRupiah(
                                            preview.sales_bank_transfer,
                                        )}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-pastel-rose-foreground">
                                    <span>Nota Dibatalkan (Void)</span>
                                    <span>
                                        {formatNumber(
                                            preview.voided_sales_count,
                                        )}{' '}
                                        nota
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
                        <div>
                            <CardTitle className="text-base">
                                Balance Stok Harian ({preview.business_date})
                            </CardTitle>
                            <CardDescription>
                                Stok Awal + Masuk − Keluar ± Penyesuaian + Void
                                = Stok Akhir (dalam satuan dasar).
                            </CardDescription>
                        </div>

                        <Badge
                            variant={stockMismatchCount > 0 ? 'rose' : 'mint'}
                        >
                            {stockMismatchCount > 0 ? (
                                <AlertTriangle className="size-3" />
                            ) : (
                                <CheckCircle2 className="size-3" />
                            )}
                            {stockMismatchCount > 0
                                ? `${stockMismatchCount} barang selisih ledger`
                                : 'Semua ledger sinkron'}
                        </Badge>
                    </CardHeader>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">Barang</th>
                                        <th className="px-5 py-3 text-right">
                                            Awal
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Masuk
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Keluar
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Adj
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Void
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Akhir
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Stok DB
                                        </th>
                                        <th className="px-5 py-3">Ledger</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {stockRows.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="px-5 py-10 text-center text-muted-foreground"
                                            >
                                                Belum ada barang aktif atau
                                                mutasi stok pada tanggal ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        stockRows.map((row) => (
                                            <tr key={row.product_id}>
                                                <td className="px-5 py-3.5">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-medium text-foreground">
                                                            {row.name}
                                                        </span>
                                                        <span className="font-mono text-[11px] text-muted-foreground">
                                                            {row.sku} •{' '}
                                                            {row.base_unit_name}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-muted-foreground tabular-nums">
                                                    {formatNumber(
                                                        row.opening_stock,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-pastel-mint-foreground tabular-nums">
                                                    +
                                                    {formatNumber(row.stock_in)}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-pastel-rose-foreground tabular-nums">
                                                    −
                                                    {formatNumber(
                                                        row.stock_out,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-muted-foreground tabular-nums">
                                                    {row.stock_adjustment > 0
                                                        ? '+'
                                                        : ''}
                                                    {formatNumber(
                                                        row.stock_adjustment,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-pastel-lavender-foreground tabular-nums">
                                                    +
                                                    {formatNumber(
                                                        row.void_reversal,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-semibold text-foreground tabular-nums">
                                                    {formatNumber(
                                                        row.expected_closing_stock,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right text-muted-foreground tabular-nums">
                                                    {formatNumber(
                                                        row.current_stock,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            row.is_synced
                                                                ? 'mint'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {row.is_synced
                                                            ? 'Sinkron'
                                                            : 'Selisih'}
                                                    </Badge>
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
                    <CardHeader className="border-b border-border/70 px-5 py-4">
                        <CardTitle className="text-base">
                            Riwayat Tutup Buku
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">Tanggal</th>
                                        <th className="px-5 py-3 text-right">
                                            Kas Awal
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Seharusnya
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Aktual
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Selisih
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Transfer Bank
                                        </th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3">Petugas</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {history.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-5 py-10 text-center text-muted-foreground"
                                            >
                                                Belum ada riwayat tutup buku
                                                harian.
                                            </td>
                                        </tr>
                                    ) : (
                                        history.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-5 py-3.5 font-mono text-xs font-semibold whitespace-nowrap text-foreground">
                                                    {item.business_date}
                                                </td>
                                                <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                    {formatRupiah(
                                                        item.opening_cash,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right whitespace-nowrap text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        item.expected_closing_cash,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-semibold whitespace-nowrap text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        item.actual_closing_cash,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right font-medium whitespace-nowrap tabular-nums">
                                                    {item.cash_difference > 0
                                                        ? '+'
                                                        : ''}
                                                    {formatRupiah(
                                                        item.cash_difference,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                    {formatRupiah(
                                                        item.bank_in -
                                                            item.bank_out,
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={statusBadgeVariant(
                                                            item.status,
                                                        )}
                                                    >
                                                        {statusLabel(
                                                            item.status,
                                                        )}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3.5 whitespace-nowrap text-foreground">
                                                    {item.closed_by?.name ??
                                                        '-'}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Tutup Buku Harian</DialogTitle>
                        <DialogDescription>
                            Setelah tanggal{' '}
                            <span className="font-mono font-semibold text-foreground">
                                {preview.business_date}
                            </span>{' '}
                            ditutup, Admin tidak lagi dapat menambah atau
                            membatalkan transaksi pada tanggal tersebut (hanya
                            Super Admin yang diizinkan).
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-muted/20 p-4 text-sm tabular-nums">
                        <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">
                                Kas Seharusnya
                            </span>
                            <span className="font-medium text-foreground">
                                {formatRupiah(liveExpectedClosing)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">
                                Kas Fisik Aktual
                            </span>
                            <span className="font-semibold text-foreground">
                                {formatRupiah(actualCash)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border/70 pt-2 font-semibold">
                            <span>Status &amp; Selisih</span>
                            <Badge variant={statusBadgeVariant(liveStatus)}>
                                {statusLabel(liveStatus)} (
                                {liveDifference > 0 ? '+' : ''}
                                {formatRupiah(liveDifference)})
                            </Badge>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmOpen(false)}
                            disabled={form.processing}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            onClick={handleCloseDayConfirm}
                            disabled={form.processing}
                        >
                            {form.processing && <Spinner />}
                            Ya, Tutup Buku
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

ReconciliationsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Tutup Buku',
            href: index(),
        },
    ],
};
