import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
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

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title="Kategori Kas"
                        description="Pisahkan kategori pemasukan, biaya operasional, dan kulakan stok agar perhitungan keuntungan harian tetap akurat."
                    />

                    {canManage && (
                        <Button onClick={openCreateDialog}>
                            <Plus className="size-4" />
                            Tambah Kategori Kas
                        </Button>
                    )}
                </div>

                <Card className="py-0">
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/40 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-4 py-3">
                                            Nama Kategori
                                        </th>
                                        <th className="px-4 py-3">Jenis</th>
                                        <th className="px-4 py-3">
                                            Pengaruh Laba
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {cashCategories.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 5 : 4}
                                                className="px-4 py-10 text-center text-muted-foreground"
                                            >
                                                Belum ada data kategori kas.
                                            </td>
                                        </tr>
                                    ) : (
                                        cashCategories.map((item) => (
                                            <tr
                                                key={item.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-medium">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span>{item.name}</span>
                                                        {item.is_system && (
                                                            <Badge variant="outline">
                                                                <Lock className="mr-1 size-3" />
                                                                Sistem
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={
                                                            item.type === 'in'
                                                                ? 'default'
                                                                : 'secondary'
                                                        }
                                                    >
                                                        {typeLabel(item.type)}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={
                                                            item.affects_profit
                                                                ? 'secondary'
                                                                : 'outline'
                                                        }
                                                    >
                                                        {item.affects_profit
                                                            ? 'Masuk Laba'
                                                            : 'Non-Laba'}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={
                                                            item.is_active
                                                                ? 'secondary'
                                                                : 'outline'
                                                        }
                                                    >
                                                        {item.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'}
                                                    </Badge>
                                                </td>
                                                {canManage && (
                                                    <td className="px-4 py-3">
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
                                                                    onClick={() =>
                                                                        setDeletingItem(
                                                                            item,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="size-3.5 text-destructive" />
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

                        <div className="flex items-start gap-2">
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
