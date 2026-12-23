import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Power, Search, Users } from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import PasswordInput from '@/components/password-input';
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
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import { index, store, toggleActive, update } from '@/routes/admin/users';
import type { UserRole } from '@/types';

type UserRow = {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    role_label: string;
    is_active: boolean;
    email_verified_at: string | null;
    created_at: string | null;
};

type RoleOption = {
    value: UserRole;
    label: string;
};

type Props = {
    users: UserRow[];
    roles: RoleOption[];
};

export default function UsersIndex({ users, roles }: Props) {
    const { auth } = usePage().props;
    const getInitials = useInitials();
    const isCurrentSuperAdmin = auth.user.role === 'super_admin';
    const selectableRoles = isCurrentSuperAdmin
        ? roles
        : roles.filter((role) => role.value === 'admin');

    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserRow | null>(null);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const { data, setData, post, put, processing, errors, reset, clearErrors } =
        useForm<{
            name: string;
            email: string;
            role: UserRole;
            password: string;
            password_confirmation: string;
        }>({
            name: '',
            email: '',
            role: 'admin',
            password: '',
            password_confirmation: '',
        });

    const activeCount = users.filter((u) => u.is_active).length;
    const inactiveCount = users.length - activeCount;

    const filteredUsers = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return users.filter((user) => {
            if (roleFilter !== 'all' && user.role !== roleFilter) {
                return false;
            }

            if (keyword === '') {
                return true;
            }

            return (
                user.name.toLowerCase().includes(keyword) ||
                user.email.toLowerCase().includes(keyword)
            );
        });
    }, [users, search, roleFilter]);

    function openCreateDialog(): void {
        setEditingUser(null);
        clearErrors();
        setData({
            name: '',
            email: '',
            role: 'admin',
            password: '',
            password_confirmation: '',
        });
        setDialogOpen(true);
    }

    function openEditDialog(user: UserRow): void {
        setEditingUser(user);
        clearErrors();
        setData({
            name: user.name,
            email: user.email,
            role: user.role,
            password: '',
            password_confirmation: '',
        });
        setDialogOpen(true);
    }

    function closeDialog(): void {
        setDialogOpen(false);
        setEditingUser(null);
        reset();
        clearErrors();
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        if (editingUser) {
            put(update.url(editingUser.id), {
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

    function handleToggleActive(user: UserRow): void {
        setTogglingId(user.id);
        router.patch(
            toggleActive.url(user.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            },
        );
    }

    return (
        <>
            <Head title="Manajemen User" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Manajemen User"
                    description="Tambah akun Admin baru, perbarui data pengguna, atau nonaktifkan akses akun tanpa menghapus histori transaksi."
                    icon={Users}
                    tone="lavender"
                    action={
                        <Button onClick={openCreateDialog}>
                            <Plus className="size-4" />
                            Tambah User
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Total Pengguna"
                        value={users.length}
                        tone="neutral"
                    />
                    <StatCard
                        label="Akun Aktif"
                        value={activeCount}
                        tone="mint"
                    />
                    <StatCard
                        label="Akun Nonaktif"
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
                                placeholder="Cari nama atau email..."
                                className="pl-9"
                            />
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/50 p-1">
                            {(
                                [
                                    { value: 'all', label: 'Semua' },
                                    {
                                        value: 'super_admin',
                                        label: 'Super Admin',
                                    },
                                    { value: 'admin', label: 'Admin' },
                                ] as const
                            ).map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => setRoleFilter(option.value)}
                                    className={cn(
                                        'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                        roleFilter === option.value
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
                                        <th className="px-5 py-3">Pengguna</th>
                                        <th className="px-5 py-3">Email</th>
                                        <th className="px-5 py-3">Role</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">
                                            Aksi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {filteredUsers.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-5 py-12 text-center text-muted-foreground"
                                            >
                                                {users.length === 0
                                                    ? 'Belum ada data pengguna.'
                                                    : 'Tidak ada pengguna yang cocok dengan pencarian.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredUsers.map((user) => {
                                            const isSelf =
                                                user.id === auth.user.id;
                                            const isToggling =
                                                togglingId === user.id;

                                            return (
                                                <tr
                                                    key={user.id}
                                                    className="transition-colors hover:bg-muted/30"
                                                >
                                                    <td className="px-5 py-3.5 font-medium">
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className={cn(
                                                                    'flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                                                                    user.role ===
                                                                        'super_admin'
                                                                        ? 'border-pastel-lavender-border bg-pastel-lavender text-pastel-lavender-foreground'
                                                                        : 'border-pastel-sky-border bg-pastel-sky text-pastel-sky-foreground',
                                                                )}
                                                            >
                                                                {getInitials(
                                                                    user.name,
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-foreground">
                                                                    {user.name}
                                                                </span>
                                                                {isSelf && (
                                                                    <Badge variant="amber">
                                                                        Akun
                                                                        Anda
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-muted-foreground">
                                                        {user.email}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                user.role ===
                                                                'super_admin'
                                                                    ? 'lavender'
                                                                    : 'sky'
                                                            }
                                                        >
                                                            {user.role_label}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <Badge
                                                            variant={
                                                                user.is_active
                                                                    ? 'mint'
                                                                    : 'rose'
                                                            }
                                                        >
                                                            {user.is_active
                                                                ? 'Aktif'
                                                                : 'Nonaktif'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    openEditDialog(
                                                                        user,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Button>
                                                            <Button
                                                                variant={
                                                                    user.is_active
                                                                        ? 'outline'
                                                                        : 'default'
                                                                }
                                                                size="sm"
                                                                disabled={
                                                                    isSelf ||
                                                                    isToggling
                                                                }
                                                                className={
                                                                    user.is_active &&
                                                                    !isSelf
                                                                        ? 'hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground'
                                                                        : undefined
                                                                }
                                                                onClick={() =>
                                                                    handleToggleActive(
                                                                        user,
                                                                    )
                                                                }
                                                            >
                                                                {isToggling ? (
                                                                    <Spinner />
                                                                ) : (
                                                                    <Power className="size-3.5" />
                                                                )}
                                                                {user.is_active
                                                                    ? 'Nonaktifkan'
                                                                    : 'Aktifkan'}
                                                            </Button>
                                                        </div>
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
                            {editingUser ? 'Edit Pengguna' : 'Tambah Pengguna'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingUser
                                ? 'Perbarui informasi akun. Kosongkan password jika tidak ingin menggantinya.'
                                : 'Akun baru akan langsung aktif dan email otomatis terverifikasi.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="user-name">Nama Lengkap</Label>
                            <Input
                                id="user-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder="Contoh: Budi Santoso"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="user-email">Alamat Email</Label>
                            <Input
                                id="user-email"
                                type="email"
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                placeholder="contoh@posgrosir.local"
                                required
                            />
                            <InputError message={errors.email} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="user-role">Role</Label>
                            <Select
                                value={data.role}
                                onValueChange={(value) =>
                                    setData('role', value as UserRole)
                                }
                            >
                                <SelectTrigger
                                    id="user-role"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Pilih role" />
                                </SelectTrigger>
                                <SelectContent>
                                    {selectableRoles.map((role) => (
                                        <SelectItem
                                            key={role.value}
                                            value={role.value}
                                        >
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.role} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="user-password">
                                Password{' '}
                                {editingUser && (
                                    <span className="font-normal text-muted-foreground">
                                        (opsional)
                                    </span>
                                )}
                            </Label>
                            <PasswordInput
                                id="user-password"
                                value={data.password}
                                onChange={(e) =>
                                    setData('password', e.target.value)
                                }
                                placeholder="Minimal 8 karakter"
                                autoComplete="new-password"
                                required={!editingUser}
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="user-password-confirmation">
                                Konfirmasi Password
                            </Label>
                            <PasswordInput
                                id="user-password-confirmation"
                                value={data.password_confirmation}
                                onChange={(e) =>
                                    setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                                placeholder="Ulangi password"
                                autoComplete="new-password"
                                required={!editingUser || data.password !== ''}
                            />
                            <InputError
                                message={errors.password_confirmation}
                            />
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
                                {editingUser ? 'Simpan Perubahan' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Manajemen User',
            href: index(),
        },
    ],
};
