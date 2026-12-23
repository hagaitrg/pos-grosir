import { Head, useForm } from '@inertiajs/react';
import { Lock, ShieldCheck } from 'lucide-react';
import type { FormEvent } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { index, update } from '@/routes/admin/permissions';
import type { PermissionKey, UserRole } from '@/types';

type PermissionItem = {
    value: PermissionKey;
    label: string;
    description: string;
    group: string;
};

type Props = {
    targetRole: {
        value: UserRole;
        label: string;
    };
    allowedPermissions: PermissionKey[];
    permissions: PermissionItem[];
    superAdminPermissions: PermissionItem[];
};

const GROUP_ORDER = ['Operasional & Laporan', 'Administrasi Sistem'];

export default function Permissions({
    targetRole,
    allowedPermissions,
    permissions,
    superAdminPermissions,
}: Props) {
    const { data, setData, put, processing, errors } = useForm<{
        role: UserRole;
        permissions: PermissionKey[];
    }>({
        role: targetRole.value,
        permissions: allowedPermissions,
    });

    const groupedPermissions = GROUP_ORDER.map((group) => ({
        group,
        items: permissions.filter((permission) => permission.group === group),
    })).filter((entry) => entry.items.length > 0);

    function togglePermission(
        permission: PermissionKey,
        checked: boolean,
    ): void {
        if (checked) {
            if (!data.permissions.includes(permission)) {
                setData('permissions', [...data.permissions, permission]);
            }

            return;
        }

        setData(
            'permissions',
            data.permissions.filter((item) => item !== permission),
        );
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        put(update.url(), {
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="Konfigurasi Hak Akses" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <Heading
                    title="Konfigurasi Hak Akses"
                    description="Atur izin akses yang dapat digunakan oleh role Admin. Perubahan akan langsung berlaku tanpa perlu login ulang."
                />

                <div className="grid gap-6 lg:grid-cols-3">
                    <form onSubmit={handleSubmit} className="lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-col gap-1.5">
                                        <CardTitle>
                                            Hak Akses Role {targetRole.label}
                                        </CardTitle>
                                        <CardDescription>
                                            Pilih fitur yang diizinkan untuk
                                            seluruh pengguna dengan role{' '}
                                            {targetRole.label}.
                                        </CardDescription>
                                    </div>
                                    <Badge variant="secondary">
                                        {data.permissions.length} dari{' '}
                                        {permissions.length} aktif
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-6">
                                <InputError
                                    message={errors.role || errors.permissions}
                                />

                                {groupedPermissions.map(
                                    ({ group, items }, groupIndex) => (
                                        <div
                                            key={group}
                                            className="flex flex-col gap-4"
                                        >
                                            {groupIndex > 0 && <Separator />}

                                            <div className="flex flex-col gap-1">
                                                <h3 className="text-sm font-medium text-foreground">
                                                    {group}
                                                </h3>
                                            </div>

                                            <div className="flex flex-col gap-3">
                                                {items.map((permission) => {
                                                    const isChecked =
                                                        data.permissions.includes(
                                                            permission.value,
                                                        );
                                                    const checkboxId = `permission-${permission.value}`;

                                                    return (
                                                        <div
                                                            key={
                                                                permission.value
                                                            }
                                                            className="flex items-start justify-between gap-4 rounded-lg border border-border/70 p-4 transition-colors hover:bg-muted/40"
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                <Checkbox
                                                                    id={
                                                                        checkboxId
                                                                    }
                                                                    checked={
                                                                        isChecked
                                                                    }
                                                                    onCheckedChange={(
                                                                        checked,
                                                                    ) =>
                                                                        togglePermission(
                                                                            permission.value,
                                                                            checked ===
                                                                                true,
                                                                        )
                                                                    }
                                                                    className="mt-0.5"
                                                                />
                                                                <div className="flex flex-col gap-1">
                                                                    <Label
                                                                        htmlFor={
                                                                            checkboxId
                                                                        }
                                                                        className="cursor-pointer text-sm leading-snug font-medium"
                                                                    >
                                                                        {
                                                                            permission.label
                                                                        }
                                                                    </Label>
                                                                    <p className="text-sm text-muted-foreground">
                                                                        {
                                                                            permission.description
                                                                        }
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <Badge
                                                                variant={
                                                                    isChecked
                                                                        ? 'default'
                                                                        : 'outline'
                                                                }
                                                                className="shrink-0"
                                                            >
                                                                {isChecked
                                                                    ? 'Aktif'
                                                                    : 'Nonaktif'}
                                                            </Badge>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ),
                                )}
                            </CardContent>

                            <CardFooter className="flex justify-end gap-3 border-t border-border/60 pt-6">
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    data-test="save-permissions-button"
                                >
                                    {processing && <Spinner />}
                                    Simpan Hak Akses
                                </Button>
                            </CardFooter>
                        </Card>
                    </form>

                    <Card className="h-fit">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <ShieldCheck className="size-5 text-primary" />
                                <CardTitle>Role Super Admin</CardTitle>
                            </div>
                            <CardDescription>
                                Super Admin selalu memiliki akses penuh ke
                                seluruh fitur dan tidak dapat dibatasi untuk
                                mencegah penguncian sistem.
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="flex flex-col gap-3">
                            {superAdminPermissions.map((permission) => (
                                <div
                                    key={permission.value}
                                    className="flex items-center justify-between gap-2 text-sm"
                                >
                                    <span className="text-foreground">
                                        {permission.label}
                                    </span>
                                    <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

Permissions.layout = {
    breadcrumbs: [
        {
            title: 'Konfigurasi Hak Akses',
            href: index(),
        },
    ],
};
