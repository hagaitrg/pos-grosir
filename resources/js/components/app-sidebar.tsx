import { Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    FolderGit2,
    LayoutGrid,
    Scale,
    ShieldCheck,
    Tags,
    Truck,
    Users,
    Wallet,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { index as adminPermissionsIndex } from '@/routes/admin/permissions';
import { index as adminUsersIndex } from '@/routes/admin/users';
import { index as masterCashCategoriesIndex } from '@/routes/master/cash-categories';
import { index as masterCategoriesIndex } from '@/routes/master/categories';
import { index as masterSuppliersIndex } from '@/routes/master/suppliers';
import { index as masterUnitsIndex } from '@/routes/master/units';
import type { NavItem } from '@/types';

const footerNavItems: NavItem[] = [
    {
        title: 'Repository',
        href: 'https://github.com/laravel/react-starter-kit',
        icon: FolderGit2,
    },
    {
        title: 'Documentation',
        href: 'https://laravel.com/docs/starter-kits#react',
        icon: BookOpen,
    },
];

export function AppSidebar() {
    const { auth } = usePage().props;
    const permissions = auth?.permissions ?? [];
    const canManageMasterData = permissions.includes('manage_master_data');
    const canManageUsers = permissions.includes('manage_users');
    const canManagePermissions = permissions.includes('manage_permissions');

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: LayoutGrid,
        },
    ];

    const masterNavItems: NavItem[] = [
        {
            title: 'Kategori Barang',
            href: masterCategoriesIndex(),
            icon: Tags,
        },
        {
            title: 'Satuan Grosir',
            href: masterUnitsIndex(),
            icon: Scale,
        },
        {
            title: 'Kategori Kas',
            href: masterCashCategoriesIndex(),
            icon: Wallet,
        },
        {
            title: 'Supplier',
            href: masterSuppliersIndex(),
            icon: Truck,
        },
    ];

    const adminNavItems: NavItem[] = [
        ...(canManageUsers
            ? [
                  {
                      title: 'Manajemen User',
                      href: adminUsersIndex(),
                      icon: Users,
                  },
              ]
            : []),
        ...(canManagePermissions
            ? [
                  {
                      title: 'Hak Akses',
                      href: adminPermissionsIndex(),
                      icon: ShieldCheck,
                  },
              ]
            : []),
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} label="Utama" />
                {canManageMasterData && (
                    <NavMain items={masterNavItems} label="Master Data" />
                )}
                {adminNavItems.length > 0 && (
                    <NavMain items={adminNavItems} label="Administrasi" />
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
