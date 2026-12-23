import { usePage } from '@inertiajs/react';
import { Store } from 'lucide-react';

export default function AppLogo() {
    const { name } = usePage().props;

    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
                <Store className="size-4" />
            </div>
            <div className="ml-1 grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold text-sidebar-foreground">
                    {name}
                </span>
                <span className="truncate text-[11px] text-muted-foreground">
                    Stok &amp; Keuangan
                </span>
            </div>
        </>
    );
}
