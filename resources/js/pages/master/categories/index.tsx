import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import { destroy, index, store, update } from '@/routes/master/categories';

type CategoryRow = {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    is_active: boolean;
    created_at: string | null;
};

type Props = {
    categories: CategoryRow[];
};

export default function CategoriesIndex({ categories }: Props) {
    const { auth } = usePage().props;
    const canManage =
        auth?.permissions?.includes('manage_master_data') ?? false;

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<CategoryRow | null>(null);
    const [deletingItem, setDeletingItem] = useState<CategoryRow | null>(null);
    const [deleting, setDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } =
        useForm({
            name: '',
            slug: '',
            description: '',
            is_active: true,
        });

    function openCreateDialog(): void {
        setEditingItem(null);
        clearErrors();
        setData({
            name: '',
            slug: '',
            description: '',
            is_active: true,
        });
        setDialogOpen(true);
    }

    function openEditDialog(category: CategoryRow): void {
        setEditingItem(category);
        clearErrors();
        setData({
            name: category.name,
            slug: category.slug,
            description: category.description ?? '',
            is_active: category.is_active,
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
            <Head title="Kategori Barang" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title="Kategori Barang"
                        description="Kelola pengelompokan produk grosir agar pencarian dan laporan stok lebih rapi."
                    />

                    {canManage && (
                        <Button onClick={openCreateDialog}>
                            <Plus className="size-4" />
                            Tambah Kategori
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
                                        <th className="px-4 py-3">Slug</th>
                                        <th className="px-4 py-3">Deskripsi</th>
                                        <th className="px-4 py-3">Status</th>
                                        {canManage && (
                                            <th className="px-4 py-3 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {categories.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 5 : 4}
                                                className="px-4 py-10 text-center text-muted-foreground"
                                            >
                                                Belum ada kategori barang.
                                            </td>
                                        </tr>
                                    ) : (
                                        categories.map((category) => (
                                            <tr
                                                key={category.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-medium">
                                                    {category.name}
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                                    {category.slug}
                                                </td>
                                                <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">
                                                    {category.description ||
                                                        '-'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge
                                                        variant={
                                                            category.is_active
                                                                ? 'secondary'
                                                                : 'outline'
                                                        }
                                                    >
                                                        {category.is_active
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
                                                                        category,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        category,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5 text-destructive" />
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
                            {editingItem
                                ? 'Edit Kategori Barang'
                                : 'Tambah Kategori Barang'}
                        </DialogTitle>
                        <DialogDescription>
                            Lengkapi informasi kategori barang grosir di bawah
                            ini.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="category-name">Nama Kategori</Label>
                            <Input
                                id="category-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Contoh: Sembako"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="category-slug">
                                Slug{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="category-slug"
                                value={data.slug}
                                onChange={(e) =>
                                    setData('slug', e.target.value)
                                }
                                placeholder="Otomatis dari nama kategori"
                            />
                            <p className="text-xs text-muted-foreground">
                                Kosongkan untuk dibuat otomatis dari nama.
                            </p>
                            <InputError message={errors.slug} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="category-description">
                                Deskripsi{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <textarea
                                id="category-description"
                                value={data.description}
                                onChange={(e) =>
                                    setData('description', e.target.value)
                                }
                                rows={3}
                                placeholder="Keterangan singkat kategori"
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
                            />
                            <InputError message={errors.description} />
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="category-active"
                                checked={data.is_active}
                                onCheckedChange={(checked) =>
                                    setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="category-active"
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
                        <DialogTitle>Hapus Kategori Barang</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus kategori{' '}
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

CategoriesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kategori Barang',
            href: index(),
        },
    ],
};
