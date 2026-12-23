import { Link, usePage } from '@inertiajs/react';
import { ArrowLeftRight, ClipboardCheck, Package, Store } from 'lucide-react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

const HIGHLIGHTS = [
    {
        icon: Package,
        tone: 'border-pastel-mint-border bg-pastel-mint text-pastel-mint-foreground',
        title: 'Multi-Satuan Grosir Tanpa Desimal',
        description:
            'Pcs, 1/2 Lusin, Lusin, hingga Dus otomatis terkonversi ke stok satuan dasar secara akurat.',
    },
    {
        icon: ArrowLeftRight,
        tone: 'border-pastel-sky-border bg-pastel-sky text-pastel-sky-foreground',
        title: 'Pisahkan Kas Laci & Transfer Bank',
        description:
            'Catatan tunai dan mutasi rekening bank terpisah jelas agar hitungan fisik laci selalu klop.',
    },
    {
        icon: ClipboardCheck,
        tone: 'border-pastel-lavender-border bg-pastel-lavender text-pastel-lavender-foreground',
        title: 'Tutup Buku & Cek Balance Akhir Hari',
        description:
            'Pantau status balance, lebih, atau kurang setiap malam lengkap dengan rekap WIB otomatis.',
    },
] as const;

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="grid min-h-svh bg-background lg:grid-cols-[1.08fr_1fr]">
            <aside className="hidden flex-col justify-between border-r border-border bg-sidebar p-10 lg:flex xl:p-14">
                <Link href={home()} className="flex w-fit items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                        <Store className="size-5" />
                    </div>
                    <div className="flex flex-col leading-tight">
                        <span className="text-base font-semibold tracking-tight text-sidebar-foreground">
                            {name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            Stok &amp; Keuangan Toko
                        </span>
                    </div>
                </Link>

                <div className="my-auto flex max-w-lg flex-col gap-8 py-10">
                    <div className="flex flex-col gap-3">
                        <span className="w-fit rounded-full border border-pastel-mint-border bg-pastel-mint px-3 py-1 text-xs font-medium text-pastel-mint-foreground">
                            Buku Kas &amp; Stok Digital
                        </span>
                        <h2 className="text-3xl leading-tight font-semibold tracking-tight text-foreground xl:text-4xl">
                            Pembukuan grosir lebih tenang, stok dan kas selalu
                            klop.
                        </h2>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            Kelola barang masuk dan keluar, transaksi penjualan,
                            pengeluaran operasional, hingga tutup buku harian
                            dalam satu tempat yang rapi dan ramah mata.
                        </p>
                    </div>

                    <div className="flex flex-col gap-4">
                        {HIGHLIGHTS.map((item) => {
                            const Icon = item.icon;

                            return (
                                <div
                                    key={item.title}
                                    className="flex items-start gap-3.5 rounded-xl border border-border/80 bg-card/80 p-4 shadow-xs"
                                >
                                    <div
                                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${item.tone}`}
                                    >
                                        <Icon className="size-4" />
                                    </div>
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-sm font-semibold text-foreground">
                                            {item.title}
                                        </span>
                                        <span className="text-xs leading-relaxed text-muted-foreground">
                                            {item.description}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/80 pt-5 text-xs text-muted-foreground">
                    <span>Zona waktu operasional: WIB (Asia/Jakarta)</span>
                    <span className="tabular-nums">
                        Tunai &amp; Transfer Bank
                    </span>
                </div>
            </aside>

            <main className="flex flex-col items-center justify-center p-6 sm:p-10">
                <div className="flex w-full max-w-md flex-col gap-6">
                    <Link
                        href={home()}
                        className="flex items-center justify-center gap-2.5 lg:hidden"
                    >
                        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                            <Store className="size-4" />
                        </div>
                        <div className="flex flex-col leading-tight">
                            <span className="text-sm font-semibold text-foreground">
                                {name}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                                Stok &amp; Keuangan Toko
                            </span>
                        </div>
                    </Link>

                    <div className="rounded-2xl border border-border/80 bg-card p-7 shadow-xs sm:p-8">
                        <div className="mb-6 flex flex-col gap-1.5">
                            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                {title}
                            </h1>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        </div>

                        {children}
                    </div>

                    <p className="text-center text-xs leading-relaxed text-muted-foreground">
                        Belum punya akun atau mengalami kendala masuk? Hubungi{' '}
                        <span className="font-medium text-foreground">
                            Pemilik Toko (Super Admin)
                        </span>{' '}
                        untuk pembuatan atau pengaktifan akun.
                    </p>
                </div>
            </main>
        </div>
    );
}
