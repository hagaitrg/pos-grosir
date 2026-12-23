import { Head, Link, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Ban,
    Banknote,
    Building2,
    Plus,
    ReceiptText,
    Wallet,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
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
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { formatDateTimeWib, formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { create, index, voidMethod } from '@/routes/sales';

type PaymentMethodValue = 'cash' | 'bank_transfer';

type SaleItemDetail = {
    id: number;
    product_id: number;
    product_name_snapshot: string;
    unit_name_snapshot: string;
    conversion_factor_snapshot: number;
    quantity: number;
    base_quantity: number;
    base_unit_cost_snapshot: number;
    unit_price_snapshot: number;
    subtotal: number;
    total_cost: number;
    profit: number;
};

type CashTransactionSummary = {
    id: number;
    code: string;
    type: 'in' | 'out';
    payment_method: PaymentMethodValue;
    amount: number;
    status: 'posted' | 'voided';
    description: string;
    transacted_at: string;
    void_reason: string | null;
    cash_category?: { id: number; name: string } | null;
};

type SaleDetail = {
    id: number;
    invoice_number: string;
    sold_at: string;
    customer_name: string | null;
    payment_method: PaymentMethodValue;
    status: 'completed' | 'voided';
    subtotal: number;
    discount: number;
    total: number;
    total_cost: number;
    gross_profit: number;
    notes: string | null;
    voided_at: string | null;
    void_reason: string | null;
    created_by?: { id: number; name: string } | null;
    voided_by?: { id: number; name: string } | null;
    items: SaleItemDetail[];
    cash_transactions: CashTransactionSummary[];
};

type Props = {
    sale: SaleDetail;
};

export default function SalesShow({ sale }: Props) {
    const [voidDialogOpen, setVoidDialogOpen] = useState(false);

    const voidForm = useForm({
        void_reason: '',
    });

    const isVoided = sale.status === 'voided';
    const isCash = sale.payment_method === 'cash';

    function handleVoidSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        voidForm.post(voidMethod.url(sale.id), {
            preserveScroll: true,
            onSuccess: () => {
                setVoidDialogOpen(false);
                voidForm.reset();
            },
        });
    }

    return (
        <>
            <Head title={`Nota ${sale.invoice_number}`} />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title={`Nota ${sale.invoice_number}`}
                    description={`Dicatat oleh ${sale.created_by?.name ?? '-'} pada ${formatDateTimeWib(sale.sold_at)}.`}
                    icon={ReceiptText}
                    tone={isVoided ? 'rose' : 'mint'}
                    action={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" asChild>
                                <Link href={index()}>
                                    <ArrowLeft className="size-4" />
                                    Kembali
                                </Link>
                            </Button>

                            {isVoided ? (
                                <Button asChild>
                                    <Link href={create()}>
                                        <Plus className="size-4" />
                                        Input Ulang Penjualan
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        voidForm.clearErrors();
                                        setVoidDialogOpen(true);
                                    }}
                                    className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                >
                                    <Ban className="size-4" />
                                    Void Penjualan
                                </Button>
                            )}
                        </div>
                    }
                />

                {isVoided && (
                    <Card className="border-pastel-rose-border bg-pastel-rose/35 py-0 shadow-xs">
                        <CardContent className="flex items-start gap-3 px-5 py-4 text-sm text-pastel-rose-foreground">
                            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                            <div className="flex flex-col gap-1">
                                <span className="font-semibold">
                                    Transaksi ini telah dibatalkan (Void)
                                </span>
                                <span>
                                    Dibatalkan oleh{' '}
                                    <span className="font-medium">
                                        {sale.voided_by?.name ?? '-'}
                                    </span>{' '}
                                    pada {formatDateTimeWib(sale.voided_at)}.
                                    Stok telah dikembalikan ke ledger dan kas
                                    terkait ikut di-void.
                                </span>
                                <span className="font-medium">
                                    Alasan: {sale.void_reason || '-'}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="border-border/80 py-4 shadow-xs">
                        <CardContent className="flex flex-col gap-1 px-5">
                            <span className="text-xs font-medium text-muted-foreground">
                                Status Transaksi
                            </span>
                            <div>
                                <Badge variant={isVoided ? 'rose' : 'mint'}>
                                    {isVoided ? 'Dibatalkan (Void)' : 'Selesai'}
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 py-4 shadow-xs">
                        <CardContent className="flex flex-col gap-1 px-5">
                            <span className="text-xs font-medium text-muted-foreground">
                                Metode Pembayaran
                            </span>
                            <div>
                                <Badge variant={isCash ? 'mint' : 'sky'}>
                                    {isCash ? (
                                        <Banknote className="size-3" />
                                    ) : (
                                        <Building2 className="size-3" />
                                    )}
                                    {isCash ? 'Tunai' : 'Transfer Bank'}
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 py-4 shadow-xs">
                        <CardContent className="flex flex-col gap-1 px-5">
                            <span className="text-xs font-medium text-muted-foreground">
                                Pelanggan
                            </span>
                            <span className="truncate text-sm font-semibold text-foreground">
                                {sale.customer_name || 'Umum'}
                            </span>
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 py-4 shadow-xs">
                        <CardContent className="flex flex-col gap-1 px-5">
                            <span className="text-xs font-medium text-muted-foreground">
                                Total Nota
                            </span>
                            <span
                                className={cn(
                                    'text-lg font-semibold text-foreground tabular-nums',
                                    isVoided && 'line-through opacity-70',
                                )}
                            >
                                {formatRupiah(sale.total)}
                            </span>
                        </CardContent>
                    </Card>
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <CardHeader className="border-b border-border/70 px-5 py-4">
                        <CardTitle className="text-base">
                            Rincian Barang (Snapshot Harga &amp; HPP)
                        </CardTitle>
                        <CardDescription>
                            Harga dan HPP disimpan permanen saat transaksi
                            terjadi sehingga perubahan harga barang tidak
                            memengaruhi histori nota ini.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">Barang</th>
                                        <th className="px-5 py-3">Satuan</th>
                                        <th className="px-5 py-3 text-right">
                                            Qty
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Stok Dasar
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Harga Satuan
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Subtotal
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            HPP
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Laba
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {sale.items.map((item) => (
                                        <tr key={item.id}>
                                            <td className="px-5 py-3.5 font-medium text-foreground">
                                                {item.product_name_snapshot}
                                            </td>
                                            <td className="px-5 py-3.5 text-muted-foreground">
                                                {item.unit_name_snapshot}
                                                {item.conversion_factor_snapshot >
                                                    1 && (
                                                    <span className="ml-1 text-xs tabular-nums">
                                                        (isi{' '}
                                                        {
                                                            item.conversion_factor_snapshot
                                                        }
                                                        )
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap text-foreground tabular-nums">
                                                {formatNumber(item.quantity)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatNumber(
                                                    item.base_quantity,
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap text-foreground tabular-nums">
                                                {formatRupiah(
                                                    item.unit_price_snapshot,
                                                )}
                                            </td>
                                            <td className="px-5 py-3.5 text-right font-medium whitespace-nowrap text-foreground tabular-nums">
                                                {formatRupiah(item.subtotal)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                                                {formatRupiah(item.total_cost)}
                                            </td>
                                            <td
                                                className={cn(
                                                    'px-5 py-3.5 text-right font-medium whitespace-nowrap tabular-nums',
                                                    item.profit >= 0
                                                        ? 'text-pastel-mint-foreground'
                                                        : 'text-pastel-rose-foreground',
                                                )}
                                            >
                                                {formatRupiah(item.profit)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Wallet className="size-4 text-muted-foreground" />
                                Catatan Kas Terhubung
                            </CardTitle>
                            <CardDescription>
                                Arus kas masuk otomatis yang dibuat dari
                                transaksi penjualan ini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {sale.cash_transactions.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Tidak ada catatan kas untuk nota ini (total
                                    pembayaran Rp 0).
                                </p>
                            ) : (
                                sale.cash_transactions.map((cash) => (
                                    <div
                                        key={cash.id}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/20 p-4"
                                    >
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-xs font-semibold text-foreground">
                                                    {cash.code}
                                                </span>
                                                <Badge
                                                    variant={
                                                        cash.status === 'voided'
                                                            ? 'rose'
                                                            : 'mint'
                                                    }
                                                >
                                                    {cash.status === 'voided'
                                                        ? 'Dibatalkan'
                                                        : 'Tercatat'}
                                                </Badge>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {cash.cash_category?.name ??
                                                    'Penjualan'}{' '}
                                                •{' '}
                                                {cash.payment_method === 'cash'
                                                    ? 'Tunai'
                                                    : 'Transfer Bank'}
                                            </span>
                                        </div>

                                        <span
                                            className={cn(
                                                'text-sm font-semibold tabular-nums',
                                                cash.status === 'voided'
                                                    ? 'text-muted-foreground line-through'
                                                    : 'text-pastel-mint-foreground',
                                            )}
                                        >
                                            +{formatRupiah(cash.amount)}
                                        </span>
                                    </div>
                                ))
                            )}

                            {sale.notes && (
                                <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                                    <span className="font-medium text-foreground">
                                        Catatan Nota:{' '}
                                    </span>
                                    {sale.notes}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-border/80 shadow-xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Ringkasan Keuangan Nota
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2.5 text-sm tabular-nums">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span>Subtotal</span>
                                <span>{formatRupiah(sale.subtotal)}</span>
                            </div>
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span>Diskon</span>
                                <span>-{formatRupiah(sale.discount)}</span>
                            </div>
                            <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-base font-semibold text-foreground">
                                <span>Total Bayar</span>
                                <span>{formatRupiah(sale.total)}</span>
                            </div>
                            <div className="flex items-center justify-between pt-1 text-muted-foreground">
                                <span>Total HPP (Snapshot)</span>
                                <span>{formatRupiah(sale.total_cost)}</span>
                            </div>
                            <div
                                className={cn(
                                    'flex items-center justify-between font-semibold',
                                    sale.gross_profit >= 0
                                        ? 'text-pastel-mint-foreground'
                                        : 'text-pastel-rose-foreground',
                                )}
                            >
                                <span>Laba Kotor</span>
                                <span>{formatRupiah(sale.gross_profit)}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog
                open={voidDialogOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        setVoidDialogOpen(false);
                        voidForm.reset();
                        voidForm.clearErrors();
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Void Penjualan?</DialogTitle>
                        <DialogDescription>
                            Nota{' '}
                            <span className="font-mono font-semibold text-foreground">
                                {sale.invoice_number}
                            </span>{' '}
                            akan ditandai dibatalkan. Stok barang otomatis
                            dikembalikan lewat ledger void reversal dan catatan
                            kas masuk terkait ikut di-void.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleVoidSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="void-reason">
                                Alasan Pembatalan
                            </Label>
                            <textarea
                                id="void-reason"
                                value={voidForm.data.void_reason}
                                onChange={(e) =>
                                    voidForm.setData(
                                        'void_reason',
                                        e.target.value,
                                    )
                                }
                                rows={3}
                                placeholder="Contoh: Salah input satuan atau pelanggan batal membeli"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                required
                            />
                            <InputError message={voidForm.errors.void_reason} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setVoidDialogOpen(false)}
                                disabled={voidForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={voidForm.processing}
                            >
                                {voidForm.processing && <Spinner />}
                                Konfirmasi Void
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

SalesShow.layout = {
    breadcrumbs: [
        {
            title: 'Penjualan',
            href: index(),
        },
        {
            title: 'Detail Nota',
            href: '#',
        },
    ],
};
