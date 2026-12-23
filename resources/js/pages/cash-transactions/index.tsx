import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    Ban,
    Banknote,
    Building2,
    ExternalLink,
    Plus,
    Search,
    Wallet,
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
import { index, store, voidMethod } from '@/routes/cash-transactions';
import { show as salesShow } from '@/routes/sales';

type CashFlowTypeValue = 'in' | 'out';
type PaymentMethodValue = 'cash' | 'bank_transfer';
type CashTransactionStatusValue = 'posted' | 'voided';

type CashTransactionRow = {
    id: number;
    code: string;
    type: CashFlowTypeValue;
    cash_category_id: number;
    payment_method: PaymentMethodValue;
    amount: number;
    status: CashTransactionStatusValue;
    reference_type: string | null;
    reference_id: number | null;
    description: string;
    transacted_at: string;
    voided_at: string | null;
    void_reason: string | null;
    cash_category?: {
        id: number;
        name: string;
        type: CashFlowTypeValue;
        affects_profit: boolean;
        is_system: boolean;
    } | null;
    created_by?: { id: number; name: string } | null;
    voided_by?: { id: number; name: string } | null;
};

type ManualCategoryOption = {
    id: number;
    name: string;
    type: CashFlowTypeValue;
    affects_profit: boolean;
    is_system: boolean;
};

type FilterCategoryOption = {
    id: number;
    name: string;
    type: CashFlowTypeValue;
};

type SelectOption<T extends string> = {
    value: T;
    label: string;
};

type Props = {
    transactions: CashTransactionRow[];
    summary: {
        total_in: number;
        total_out: number;
        net_cash: number;
        voided_count: number;
    };
    manualCategories: ManualCategoryOption[];
    allCategories: FilterCategoryOption[];
    flowTypes: SelectOption<CashFlowTypeValue>[];
    paymentMethods: SelectOption<PaymentMethodValue>[];
    saleMorphClass: string;
};

const ALL_CATEGORIES = '__all__';

export default function CashTransactionsIndex({
    transactions,
    summary,
    manualCategories,
    allCategories,
    flowTypes,
    paymentMethods,
    saleMorphClass,
}: Props) {
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | CashFlowTypeValue>(
        'all',
    );
    const [paymentFilter, setPaymentFilter] = useState<
        'all' | PaymentMethodValue
    >('all');
    const [statusFilter, setStatusFilter] = useState<
        'all' | CashTransactionStatusValue
    >('all');
    const [categoryFilter, setCategoryFilter] =
        useState<string>(ALL_CATEGORIES);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [voidTarget, setVoidTarget] = useState<CashTransactionRow | null>(
        null,
    );

    const createForm = useForm({
        type: 'out' as CashFlowTypeValue,
        cash_category_id: '',
        payment_method: 'cash' as PaymentMethodValue,
        amount: '',
        description: '',
    });

    const voidForm = useForm({
        void_reason: '',
    });

    const categoriesForSelectedType = useMemo(
        () =>
            manualCategories.filter((cat) => cat.type === createForm.data.type),
        [manualCategories, createForm.data.type],
    );

    const filteredTransactions = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return transactions.filter((tx) => {
            if (typeFilter !== 'all' && tx.type !== typeFilter) {
                return false;
            }

            if (
                paymentFilter !== 'all' &&
                tx.payment_method !== paymentFilter
            ) {
                return false;
            }

            if (statusFilter !== 'all' && tx.status !== statusFilter) {
                return false;
            }

            if (
                categoryFilter !== ALL_CATEGORIES &&
                String(tx.cash_category_id) !== categoryFilter
            ) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return (
                tx.code.toLowerCase().includes(keyword) ||
                tx.description.toLowerCase().includes(keyword) ||
                (tx.cash_category?.name ?? '')
                    .toLowerCase()
                    .includes(keyword) ||
                (tx.created_by?.name ?? '').toLowerCase().includes(keyword)
            );
        });
    }, [
        transactions,
        search,
        typeFilter,
        paymentFilter,
        statusFilter,
        categoryFilter,
    ]);

    function firstCategoryIdForType(type: CashFlowTypeValue): string {
        const match = manualCategories.find((cat) => cat.type === type);

        return match ? String(match.id) : '';
    }

    function openCreateDialog(): void {
        createForm.clearErrors();
        const defaultType: CashFlowTypeValue = manualCategories.some(
            (cat) => cat.type === 'out',
        )
            ? 'out'
            : 'in';

        createForm.setData({
            type: defaultType,
            cash_category_id: firstCategoryIdForType(defaultType),
            payment_method: 'cash',
            amount: '',
            description: '',
        });
        setCreateDialogOpen(true);
    }

    function closeCreateDialog(): void {
        setCreateDialogOpen(false);
        createForm.reset();
        createForm.clearErrors();
    }

    function handleFlowTypeChange(nextType: CashFlowTypeValue): void {
        createForm.setData((current) => ({
            ...current,
            type: nextType,
            cash_category_id: firstCategoryIdForType(nextType),
        }));
    }

    function handleCreateSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        createForm.transform((current) => ({
            type: current.type,
            cash_category_id: Number(current.cash_category_id),
            payment_method: current.payment_method,
            amount: Number.parseInt(current.amount, 10) || 0,
            description: current.description.trim(),
        }));

        createForm.post(store.url(), {
            preserveScroll: true,
            onSuccess: closeCreateDialog,
        });
    }

    function openVoidDialog(tx: CashTransactionRow): void {
        voidForm.clearErrors();
        voidForm.setData('void_reason', '');
        setVoidTarget(tx);
    }

    function closeVoidDialog(): void {
        setVoidTarget(null);
        voidForm.reset();
        voidForm.clearErrors();
    }

    function handleVoidSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (!voidTarget) {
            return;
        }

        voidForm.post(voidMethod.url(voidTarget.id), {
            preserveScroll: true,
            onSuccess: closeVoidDialog,
        });
    }

    return (
        <>
            <Head title="Arus Kas" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Arus Kas"
                    description="Catat pemasukan lain dan pengeluaran operasional maupun kulakan stok. Koreksi transaksi manual dilakukan lewat mekanisme void."
                    icon={Wallet}
                    tone="mint"
                    action={
                        <Button
                            onClick={openCreateDialog}
                            disabled={manualCategories.length === 0}
                        >
                            <Plus className="size-4" />
                            Catat Arus Kas
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Total Kas Masuk"
                        value={formatRupiah(summary.total_in)}
                        hint="Status tercatat"
                        tone="mint"
                    />
                    <StatCard
                        label="Total Kas Keluar"
                        value={formatRupiah(summary.total_out)}
                        hint="Status tercatat"
                        tone="rose"
                    />
                    <StatCard
                        label="Saldo Arus Kas"
                        value={formatRupiah(summary.net_cash)}
                        tone={summary.net_cash >= 0 ? 'sky' : 'rose'}
                    />
                    <StatCard
                        label="Transaksi Void"
                        value={formatNumber(summary.voided_count)}
                        tone="amber"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-border/70 px-5 py-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="relative w-full sm:max-w-xs">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari kode, keterangan, kategori..."
                                    className="pl-9"
                                />
                            </div>

                            <Select
                                value={categoryFilter}
                                onValueChange={setCategoryFilter}
                            >
                                <SelectTrigger className="w-full sm:w-52">
                                    <SelectValue placeholder="Semua kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_CATEGORIES}>
                                        Semua Kategori
                                    </SelectItem>
                                    {allCategories.map((cat) => (
                                        <SelectItem
                                            key={cat.id}
                                            value={String(cat.id)}
                                        >
                                            {cat.name} (
                                            {cat.type === 'in'
                                                ? 'Masuk'
                                                : 'Keluar'}
                                            )
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/50 p-1">
                                {(
                                    [
                                        { value: 'all', label: 'Semua Jenis' },
                                        { value: 'in', label: 'Masuk' },
                                        { value: 'out', label: 'Keluar' },
                                    ] as const
                                ).map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() =>
                                            setTypeFilter(option.value)
                                        }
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

                            <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/50 p-1">
                                {(
                                    [
                                        { value: 'all', label: 'Semua Status' },
                                        { value: 'posted', label: 'Tercatat' },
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
                        </div>
                    </div>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-5 py-3">
                                            Waktu (WIB)
                                        </th>
                                        <th className="px-5 py-3">Jenis</th>
                                        <th className="px-5 py-3">Kategori</th>
                                        <th className="px-5 py-3">
                                            Pembayaran
                                        </th>
                                        <th className="px-5 py-3">
                                            Keterangan
                                        </th>
                                        <th className="px-5 py-3 text-right">
                                            Nominal
                                        </th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredTransactions.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {transactions.length === 0
                                                    ? 'Belum ada catatan arus kas.'
                                                    : 'Tidak ada catatan kas yang cocok dengan pencarian atau filter.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredTransactions.map((tx) => {
                                            const isIn = tx.type === 'in';
                                            const isCash =
                                                tx.payment_method === 'cash';
                                            const isVoided =
                                                tx.status === 'voided';
                                            const isFromSale =
                                                tx.reference_type ===
                                                    saleMorphClass &&
                                                tx.reference_id !== null;

                                            return (
                                                <tr
                                                    key={tx.id}
                                                    className={cn(
                                                        'transition-colors hover:bg-muted/30',
                                                        isVoided &&
                                                            'opacity-80',
                                                    )}
                                                >
                                                    <td className="px-5 py-3.5 whitespace-nowrap">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="font-mono text-xs font-semibold text-foreground">
                                                                {tx.code}
                                                            </span>
                                                            <span className="text-xs text-muted-foreground">
                                                                {tx.created_by
                                                                    ?.name ??
                                                                    '-'}
                                                            </span>
                                                        </div>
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
                                                                ? 'Pemasukan'
                                                                : 'Pengeluaran'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-medium text-foreground">
                                                                {tx
                                                                    .cash_category
                                                                    ?.name ??
                                                                    '-'}
                                                            </span>
                                                            {isFromSale ? (
                                                                <Badge variant="lavender">
                                                                    Dari
                                                                    Penjualan
                                                                </Badge>
                                                            ) : (
                                                                tx.cash_category &&
                                                                !tx
                                                                    .cash_category
                                                                    .affects_profit && (
                                                                    <Badge variant="amber">
                                                                        Non-Laba
                                                                    </Badge>
                                                                )
                                                            )}
                                                        </div>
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
                                                    <td className="max-w-xs px-5 py-3.5">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="truncate text-foreground">
                                                                {tx.description}
                                                            </span>
                                                            {isVoided &&
                                                                tx.void_reason && (
                                                                    <span className="truncate text-xs text-pastel-rose-foreground">
                                                                        Alasan
                                                                        void:{' '}
                                                                        {
                                                                            tx.void_reason
                                                                        }
                                                                    </span>
                                                                )}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                                                        <span
                                                            className={cn(
                                                                'font-semibold',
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
                                                                : 'Tercatat'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                        {isFromSale &&
                                                        tx.reference_id !==
                                                            null ? (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                asChild
                                                            >
                                                                <Link
                                                                    href={salesShow(
                                                                        tx.reference_id,
                                                                    )}
                                                                >
                                                                    <ExternalLink className="size-3.5" />
                                                                    Lihat Nota
                                                                </Link>
                                                            </Button>
                                                        ) : !isVoided ? (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    openVoidDialog(
                                                                        tx,
                                                                    )
                                                                }
                                                                className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                                            >
                                                                <Ban className="size-3.5" />
                                                                Void
                                                            </Button>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                Sudah Void
                                                            </span>
                                                        )}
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
                open={createDialogOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        closeCreateDialog();
                    }
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Catat Arus Kas Manual</DialogTitle>
                        <DialogDescription>
                            Tambahkan pemasukan lain atau pengeluaran toko.
                            Pemasukan penjualan dicatat otomatis dari menu
                            Penjualan.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleCreateSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label>Jenis Arus Kas</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {flowTypes.map((option) => {
                                    const active =
                                        createForm.data.type === option.value;
                                    const isIn = option.value === 'in';

                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            onClick={() =>
                                                handleFlowTypeChange(
                                                    option.value,
                                                )
                                            }
                                            className={cn(
                                                'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors',
                                                active && isIn
                                                    ? 'border-pastel-mint-border bg-pastel-mint text-pastel-mint-foreground'
                                                    : active && !isIn
                                                      ? 'border-pastel-rose-border bg-pastel-rose text-pastel-rose-foreground'
                                                      : 'border-border bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                            )}
                                        >
                                            {isIn ? (
                                                <ArrowDownRight className="size-4" />
                                            ) : (
                                                <ArrowUpRight className="size-4" />
                                            )}
                                            {option.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <InputError message={createForm.errors.type} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-category">Kategori Kas</Label>
                            <Select
                                value={createForm.data.cash_category_id}
                                onValueChange={(value) =>
                                    createForm.setData(
                                        'cash_category_id',
                                        value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="cash-category"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih kategori kas" />
                                </SelectTrigger>
                                <SelectContent>
                                    {categoriesForSelectedType.map((cat) => (
                                        <SelectItem
                                            key={cat.id}
                                            value={String(cat.id)}
                                        >
                                            {cat.name}
                                            {!cat.affects_profit
                                                ? ' (Non-Laba)'
                                                : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {categoriesForSelectedType.length === 0 && (
                                <p className="text-xs text-pastel-amber-foreground">
                                    Belum ada kategori aktif untuk jenis arus
                                    kas ini.
                                </p>
                            )}
                            <InputError
                                message={createForm.errors.cash_category_id}
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label>Metode Pembayaran</Label>
                            <div className="grid grid-cols-2 gap-2">
                                {paymentMethods.map((method) => {
                                    const active =
                                        createForm.data.payment_method ===
                                        method.value;
                                    const isCash = method.value === 'cash';

                                    return (
                                        <button
                                            key={method.value}
                                            type="button"
                                            onClick={() =>
                                                createForm.setData(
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
                                message={createForm.errors.payment_method}
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-amount">Nominal (Rp)</Label>
                            <Input
                                id="cash-amount"
                                type="number"
                                min={1}
                                step={1}
                                value={createForm.data.amount}
                                onChange={(e) =>
                                    createForm.setData('amount', e.target.value)
                                }
                                placeholder="Contoh: 150000"
                                className="tabular-nums"
                                required
                            />
                            <InputError message={createForm.errors.amount} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-description">Keterangan</Label>
                            <Input
                                id="cash-description"
                                value={createForm.data.description}
                                onChange={(e) =>
                                    createForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Bayar listrik toko bulan Desember"
                                required
                            />
                            <InputError
                                message={createForm.errors.description}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={closeCreateDialog}
                                disabled={createForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    createForm.processing ||
                                    categoriesForSelectedType.length === 0
                                }
                            >
                                {createForm.processing && <Spinner />}
                                Simpan Transaksi
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={voidTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        closeVoidDialog();
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Void Transaksi Kas?</DialogTitle>
                        <DialogDescription>
                            Transaksi{' '}
                            <span className="font-mono font-semibold text-foreground">
                                {voidTarget?.code}
                            </span>{' '}
                            senilai{' '}
                            <span className="font-semibold text-foreground tabular-nums">
                                {voidTarget
                                    ? formatRupiah(voidTarget.amount)
                                    : '-'}
                            </span>{' '}
                            ({voidTarget?.description}) akan ditandai dibatalkan
                            tanpa menghapus riwayat.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleVoidSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-void-reason">
                                Alasan Pembatalan
                            </Label>
                            <textarea
                                id="cash-void-reason"
                                value={voidForm.data.void_reason}
                                onChange={(e) =>
                                    voidForm.setData(
                                        'void_reason',
                                        e.target.value,
                                    )
                                }
                                rows={3}
                                placeholder="Contoh: Salah input nominal atau duplikat pencatatan"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                required
                            />
                            <InputError message={voidForm.errors.void_reason} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={closeVoidDialog}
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

CashTransactionsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Arus Kas',
            href: index(),
        },
    ],
};
