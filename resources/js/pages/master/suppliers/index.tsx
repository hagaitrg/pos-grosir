import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2, Truck } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import { destroy, index, store, update } from '@/routes/master/suppliers';

type SupplierRow = {
    id: number;
    name: string;
    phone: string | null;
    address: string | null;
    notes: string | null;
    is_active: boolean;
    created_at: string | null;
};

type Props = {
    suppliers: SupplierRow[];
};

export default function SuppliersIndex({ suppliers }: Props) {
    const { auth } = usePage().props;
    const canManage =
        auth?.permissions?.includes('manage_master_data') ?? false;

    const [search, setSearch] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<SupplierRow | null>(null);
    const [deletingItem, setDeletingItem] = useState<SupplierRow | null>(null);
    const [deleting, setDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } =
        useForm({
            name: '',
            phone: '',
            address: '',
            notes: '',
            is_active: true,
        });

    const activeCount = suppliers.filter((s) => s.is_active).length;
    const inactiveCount = suppliers.length - activeCount;

    const filteredSuppliers = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (keyword === '') {
            return suppliers;
        }

        return suppliers.filter(
            (supplier) =>
                supplier.name.toLowerCase().includes(keyword) ||
                (supplier.phone ?? '').toLowerCase().includes(keyword) ||
                (supplier.address ?? '').toLowerCase().includes(keyword),
        );
    }, [suppliers, search]);

    function openCreateDialog(): void {
        setEditingItem(null);
        clearErrors();
        setData({
            name: '',
            phone: '',
            address: '',
            notes: '',
            is_active: true,
        });
        setDialogOpen(true);
    }

    function openEditDialog(supplier: SupplierRow): void {
        setEditingItem(supplier);
        clearErrors();
        setData({
            name: supplier.name,
            phone: supplier.phone ?? '',
            address: supplier.address ?? '',
            notes: supplier.notes ?? '',
            is_active: supplier.is_active,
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

    return (
        <>
            <Head title="Supplier" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Supplier"
                    description="Kelola daftar pemasok barang untuk memudahkan pencatatan barang masuk dan kulakan."
                    icon={Truck}
                    tone="sky"
                    action={
                        canManage ? (
                            <Button onClick={openCreateDialog}>
                                <Plus className="size-4" />
                                Tambah Supplier
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Total Supplier"
                        value={suppliers.length}
                        tone="neutral"
                    />
                    <StatCard
                        label="Supplier Aktif"
                        value={activeCount}
                        tone="mint"
                    />
                    <StatCard
                        label="Nonaktif"
                        value={inactiveCount}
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
                                placeholder="Cari nama, telepon, atau alamat..."
                                className="pl-9"
                            />
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {filteredSuppliers.length} data ditampilkan
                        </span>
                    </div>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">
                                            Nama Supplier
                                        </th>
                                        <th className="px-5 py-3">Telepon</th>
                                        <th className="px-5 py-3">Alamat</th>
                                        <th className="px-5 py-3">Catatan</th>
                                        <th className="px-5 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-5 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredSuppliers.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 6 : 5}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {suppliers.length === 0
                                                    ? 'Belum ada data supplier.'
                                                    : 'Tidak ada supplier yang cocok dengan pencarian.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredSuppliers.map((supplier) => (
                                            <tr
                                                key={supplier.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-5 py-3.5 font-medium text-foreground">
                                                    {supplier.name}
                                                </td>
                                                <td className="px-5 py-3.5 text-muted-foreground tabular-nums">
                                                    {supplier.phone || '-'}
                                                </td>
                                                <td className="max-w-xs truncate px-5 py-3.5 text-muted-foreground">
                                                    {supplier.address || '-'}
                                                </td>
                                                <td className="max-w-xs truncate px-5 py-3.5 text-muted-foreground">
                                                    {supplier.notes || '-'}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            supplier.is_active
                                                                ? 'mint'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {supplier.is_active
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
                                                                        supplier,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        supplier,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Hapus
                                                            </Button>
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
                            {editingItem ? 'Edit Supplier' : 'Tambah Supplier'}
                        </DialogTitle>
                        <DialogDescription>
                            Lengkapi kontak dan alamat supplier grosir.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="supplier-name">Nama Supplier</Label>
                            <Input
                                id="supplier-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Contoh: PT Sumber Sembako"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="supplier-phone">
                                Nomor Telepon{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="supplier-phone"
                                value={data.phone}
                                onChange={(e) =>
                                    setData('phone', e.target.value)
                                }
                                placeholder="081234567890"
                            />
                            <InputError message={errors.phone} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="supplier-address">
                                Alamat{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <textarea
                                id="supplier-address"
                                value={data.address}
                                onChange={(e) =>
                                    setData('address', e.target.value)
                                }
                                rows={2}
                                placeholder="Alamat lengkap supplier"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
                            />
                            <InputError message={errors.address} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="supplier-notes">
                                Catatan{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <textarea
                                id="supplier-notes"
                                value={data.notes}
                                onChange={(e) =>
                                    setData('notes', e.target.value)
                                }
                                rows={2}
                                placeholder="Mis. jadwal kirim setiap Senin & Kamis"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
                            />
                            <InputError message={errors.notes} />
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="supplier-active"
                                checked={data.is_active}
                                onCheckedChange={(checked) =>
                                    setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="supplier-active"
                                className="cursor-pointer font-normal"
                            >
                                Supplier aktif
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
                        <DialogTitle>Hapus Supplier</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus supplier{' '}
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

SuppliersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Supplier',
            href: index(),
        },
    ],
};
