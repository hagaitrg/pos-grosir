import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Scale, Search, Trash2 } from 'lucide-react';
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
import { destroy, index, store, update } from '@/routes/master/units';

type UnitRow = {
    id: number;
    name: string;
    code: string;
    default_conversion_factor: number | null;
    is_active: boolean;
    created_at: string | null;
};

type Props = {
    units: UnitRow[];
};

export default function UnitsIndex({ units }: Props) {
    const { auth } = usePage().props;
    const canManage =
        auth?.permissions?.includes('manage_master_data') ?? false;

    const [search, setSearch] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<UnitRow | null>(null);
    const [deletingItem, setDeletingItem] = useState<UnitRow | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        name: '',
        code: '',
        default_conversion_factor: '',
        is_active: true,
    });

    const { data, setData, processing, errors, reset, clearErrors, transform } =
        form;

    const fixedConversionCount = units.filter(
        (u) => u.default_conversion_factor !== null,
    ).length;
    const flexibleCount = units.length - fixedConversionCount;

    const filteredUnits = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        if (keyword === '') {
            return units;
        }

        return units.filter(
            (unit) =>
                unit.name.toLowerCase().includes(keyword) ||
                unit.code.toLowerCase().includes(keyword),
        );
    }, [units, search]);

    function openCreateDialog(): void {
        setEditingItem(null);
        clearErrors();
        setData({
            name: '',
            code: '',
            default_conversion_factor: '',
            is_active: true,
        });
        setDialogOpen(true);
    }

    function openEditDialog(unit: UnitRow): void {
        setEditingItem(unit);
        clearErrors();
        setData({
            name: unit.name,
            code: unit.code,
            default_conversion_factor:
                unit.default_conversion_factor !== null
                    ? String(unit.default_conversion_factor)
                    : '',
            is_active: unit.is_active,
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

        transform((current) => ({
            ...current,
            default_conversion_factor:
                current.default_conversion_factor.trim() === ''
                    ? null
                    : Number(current.default_conversion_factor),
        }));

        if (editingItem) {
            form.put(update.url(editingItem.id), {
                preserveScroll: true,
                onSuccess: closeDialog,
            });

            return;
        }

        form.post(store.url(), {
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
            <Head title="Satuan Grosir" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Satuan Grosir"
                    description="Kelola satuan jual/beli grosir seperti Pcs, 1/2 Lusin, Lusin, Dus, Pak, atau Bal."
                    icon={Scale}
                    tone="sky"
                    action={
                        canManage ? (
                            <Button onClick={openCreateDialog}>
                                <Plus className="size-4" />
                                Tambah Satuan
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Total Satuan"
                        value={units.length}
                        tone="neutral"
                    />
                    <StatCard
                        label="Konversi Tetap"
                        value={fixedConversionCount}
                        hint="mis. Pcs, Lusin"
                        tone="sky"
                    />
                    <StatCard
                        label="Sesuai per Barang"
                        value={flexibleCount}
                        hint="mis. Dus, Pak"
                        tone="amber"
                    />
                </div>

                <Card className="gap-0 border-border/80 py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
                        <div className="relative w-full sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama atau kode satuan..."
                                className="pl-9"
                            />
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {filteredUnits.length} data ditampilkan
                        </span>
                    </div>

                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 bg-muted/35 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        <th className="px-5 py-3">
                                            Nama Satuan
                                        </th>
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-5 py-3">
                                            Konversi Default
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
                                    {filteredUnits.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={canManage ? 5 : 4}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {units.length === 0
                                                    ? 'Belum ada data satuan grosir.'
                                                    : 'Tidak ada satuan yang cocok dengan pencarian.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredUnits.map((unit) => (
                                            <tr
                                                key={unit.id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <td className="px-5 py-3.5 font-medium text-foreground">
                                                    {unit.name}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant="sky"
                                                        className="font-mono"
                                                    >
                                                        {unit.code}
                                                    </Badge>
                                                </td>
                                                <td className="px-5 py-3.5 tabular-nums">
                                                    {unit.default_conversion_factor !==
                                                    null ? (
                                                        <span className="text-foreground">
                                                            {
                                                                unit.default_conversion_factor
                                                            }{' '}
                                                            <span className="text-muted-foreground">
                                                                satuan dasar
                                                            </span>
                                                        </span>
                                                    ) : (
                                                        <Badge variant="amber">
                                                            Sesuai per barang
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <Badge
                                                        variant={
                                                            unit.is_active
                                                                ? 'mint'
                                                                : 'rose'
                                                        }
                                                    >
                                                        {unit.is_active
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
                                                                        unit,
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
                                                                        unit,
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
                            {editingItem
                                ? 'Edit Satuan Grosir'
                                : 'Tambah Satuan Grosir'}
                        </DialogTitle>
                        <DialogDescription>
                            Atur nama, kode unik, dan preset faktor konversi
                            satuan grosir.
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="unit-name">Nama Satuan</Label>
                            <Input
                                id="unit-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Contoh: 1/2 Lusin atau Dus"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="unit-code">Kode Satuan</Label>
                            <Input
                                id="unit-code"
                                value={data.code}
                                onChange={(e) =>
                                    setData(
                                        'code',
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="Contoh: HALF_DOZEN"
                                className="font-mono uppercase"
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                Kode otomatis diubah menjadi huruf kapital.
                            </p>
                            <InputError message={errors.code} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="unit-factor">
                                Faktor Konversi Default{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="unit-factor"
                                type="number"
                                min={1}
                                step={1}
                                value={data.default_conversion_factor}
                                onChange={(e) =>
                                    setData(
                                        'default_conversion_factor',
                                        e.target.value,
                                    )
                                }
                                placeholder="Kosongkan jika berbeda tiap barang (mis. Dus)"
                            />
                            <p className="text-xs text-muted-foreground">
                                Gunakan angka bulat (mis. 6 untuk 1/2 Lusin, 12
                                untuk Lusin).
                            </p>
                            <InputError
                                message={errors.default_conversion_factor}
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="unit-active"
                                checked={data.is_active}
                                onCheckedChange={(checked) =>
                                    setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="unit-active"
                                className="cursor-pointer font-normal"
                            >
                                Satuan aktif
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
                        <DialogTitle>Hapus Satuan Grosir</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus satuan{' '}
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

UnitsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Satuan Grosir',
            href: index(),
        },
    ],
};
