import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Lock, Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { StatCard } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { cn } from '@/lib/utils';
import { destroy, index, store, update } from '@/routes/master/cash-categories';

type CashFlowTypeValue = 'in' | 'out';

type CashCategoryRow = {
    id: number;
    name: string;
    type: CashFlowTypeValue;
    affects_profit: boolean;
    is_system: boolean;
    is_active: boolean;
    created_at: string | null;
};

type TypeOption = {
    value: CashFlowTypeValue;
    label: string;
};

type Props = {
    cashCategories: CashCategoryRow[];
    types: TypeOption[];
};

export default function CashCategoriesIndex({ cashCategories, types }: Props) {
    const { auth } = usePage().props;
    const canManage =
        auth?.permissions?.includes('manage_master_data') ?? false;

    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | CashFlowTypeValue>(
        'all',
    );
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<CashCategoryRow | null>(
        null,
    );
    const [deletingItem, setDeletingItem] = useState<CashCategoryRow | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } =
        useForm<{
            name: string;
            type: CashFlowTypeValue;
            affects_profit: boolean;
            is_active: boolean;
        }>({
            name: '',
            type: 'out',
            affects_profit: true,
            is_active: true,
        });

    const incomeCount = cashCategories.filter((c) => c.type === 'in').length;
    const expenseCount = cashCategories.filter((c) => c.type === 'out').length;
    const systemCount = cashCategories.filter((c) => c.is_system).length;

    const filteredItems = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return cashCategories.filter((item) => {
            if (typeFilter !== 'all' && item.type !== typeFilter) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return item.name.toLowerCase().includes(keyword);
        });
    }, [cashCategories, search, typeFilter]);

    function openCreateDialog(): void {
        setEditingItem(null);
        clearErrors();
        setData({
            name: '',
            type: 'out',
            affects_profit: true,
            is_active: true,
        });
        setDialogOpen(true);
    }

    function openEditDialog(item: CashCategoryRow): void {
        setEditingItem(item);
        clearErrors();
        setData({
            name: item.name,
            type: item.type,
            affects_profit: item.affects_profit,
            is_active: item.is_active,
        });
        setDialogOpen(true);
    }

    function closeDialog(): void {
        setDialogOpen(false);
        setEditingItem(null);
        reset();
        clearErrors();
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (editingItem) {
            put(update.url(editingItem.id), {
                preserveScroll: true,
                onSuccess: closeDialog,
            });

            return;
        }

        post(store.url(), {
            preserveScroll: true,
            onSuccess: closeDialog,
        });
    }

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

    function typeLabel(value: CashFlowTypeValue): string {
        return types.find((t) => t.value === value)?.label ?? value;
    }

    return (
        <>
            <Head title="Kategori Kas" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Kategori Kas"
                    description="Pisahkan kategori pemasukan, biaya operasional, dan kulakan stok agar perhitungan keuntungan harian tetap akurat."
                    icon={Wallet}
                    tone="amber"
                    action={
                        canManage ? (
                            <Button onClick={openCreateDialog}>
                                <Plus className="size-4" />
                                Tambah Kategori Kas
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Kategori Pemasukan"
                        value={incomeCount}
                        tone="mint"
                    />
                    <StatCard
                        label="Kategori Pengeluaran"
                        value={expenseCount}
                        tone="rose"
                    />
                    <StatCard
                        label="Kategori Sistem"
                        value={systemCount}
                        hint="Terkunci"
                        tone="lavender"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama kategori kas..."
                                className="pl-9"
                            />
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/50 p-1">
                            {(
                                [
                                    { value: 'all', label: 'Semua' },
                                    { value: 'in', label: 'Pemasukan' },
                                    { value: 'out', label: 'Pengeluaran' },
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
                                            Nama Kategori
                                        </th>
                                        <th className="px-5 py-3">Jenis</th>
                                        <th className="px-5 py-3">
                                            Pengaruh Laba
                                        </th>
                                        <th className="px-5 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-5 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredItems.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 5 : 4}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {cashCategories.length === 0
                                                    ? 'Belum ada data kategori kas.'
                                                    : 'Tidak ada kategori kas yang cocok dengan filter.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredItems.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-5 py-3.5 font-medium text-foreground">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span>{item.name}</span>
                                                        {item.is_system && (
                                                            <Badge variant="lavender">
                                                                <Lock className="size-3" />
                                                                Sistem
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            item.type === 'in'
                                                                ? 'mint'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {typeLabel(item.type)}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            item.affects_profit
                                                                ? 'mint'
                                                                : 'amber'
                                                        }
                                                    >
                                                        {item.affects_profit
                                                            ? 'Masuk Laba'
                                                            : 'Non-Laba'}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            item.is_active
                                                                ? 'mint'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {item.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                </td>
                                                {canManage && (
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    openEditDialog(
                                                                        item,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Button>
                                                            {!item.is_system && (
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                                                    onClick={() =>
                                                                        setDeletingItem(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="size-3.5" />
                                                                    Hapus
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))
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
                        <DialogTitle>
                            {editingItem
                                ? 'Edit Kategori Kas'
                                : 'Tambah Kategori Kas'}
                        </DialogTitle>
                        <DialogDescription>
                            Tentukan apakah kategori ini memengaruhi perhitungan
                            keuntungan operasional harian.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-category-name">
                                Nama Kategori
                            </Label>
                            <Input
                                id="cash-category-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Contoh: Listrik & Air"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="cash-category-type">
                                Jenis Arus Kas
                            </Label>
                            <Select
                                value={data.type}
                                disabled={editingItem?.is_system === true}
                                onValueChange={(value) =>
                                    setData('type', value as CashFlowTypeValue)
                                }
                            >
                                <SelectTrigger
                                    id="cash-category-type"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih jenis arus kas" />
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
                            {editingItem?.is_system && (
                                <p className="text-xs text-muted-foreground">
                                    Jenis kategori kas sistem tidak dapat
                                    diubah.
                                </p>
                            )}
                            <InputError message={errors.type} />
                        </div>

                        <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/30 p-3">
                            <Checkbox
                                id="cash-category-profit"
                                checked={data.affects_profit}
                                onCheckedChange={(checked) =>
                                    setData('affects_profit', checked === true)
                                }
                                className="mt-0.5"
                            />
                            <div className="flex flex-col gap-0.5">
                                <Label
                                    htmlFor="cash-category-profit"
                                    className="cursor-pointer font-normal"
                                >
                                    Memengaruhi laba bersih operasional
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Matikan untuk kulakan stok atau perpindahan
                                    aset agar tidak double-count dengan HPP.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="cash-category-active"
                                checked={data.is_active}
                                onCheckedChange={(checked) =>
                                    setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="cash-category-active"
                                className="cursor-pointer font-normal"
                            >
                                Kategori aktif
                            </Label>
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
                                {editingItem ? 'Simpan Perubahan' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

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
                        <DialogTitle>Hapus Kategori Kas</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus kategori kas{' '}
                            <span className="font-medium text-foreground">
                                {deletingItem?.name}
                            </span>
                            ? Tindakan ini tidak dapat dibatalkan.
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

CashCategoriesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kategori Kas',
            href: index(),
        },
    ],
};
