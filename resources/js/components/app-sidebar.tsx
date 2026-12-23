import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    BarChart3,
    ClipboardCheck,
    LayoutGrid,
    Package,
    Scale,
    ShieldCheck,
    ShoppingCart,
    Tags,
    Truck,
    Users,
    Wallet,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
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
import { index as cashTransactionsIndex } from '@/routes/cash-transactions';
import { index as masterCashCategoriesIndex } from '@/routes/master/cash-categories';
import { index as masterCategoriesIndex } from '@/routes/master/categories';
import { index as masterSuppliersIndex } from '@/routes/master/suppliers';
import { index as masterUnitsIndex } from '@/routes/master/units';
import { index as productsIndex } from '@/routes/products';
import { index as reconciliationsIndex } from '@/routes/reconciliations';
import { index as reportsIndex } from '@/routes/reports';
import { index as salesIndex } from '@/routes/sales';
import { index as stockMovementsIndex } from '@/routes/stock-movements';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage().props;
    const permissions = auth?.permissions ?? [];
    const canViewReports = permissions.includes('view_reports');
    const canManageProducts = permissions.includes('manage_products');
    const canManageStock = permissions.includes('manage_stock');
    const canManageSales = permissions.includes('manage_sales');
    const canManageCashFlows = permissions.includes('manage_cash_flows');
    const canManageReconciliation = permissions.includes(
        'manage_reconciliation',
    );
    const canManageMasterData = permissions.includes('manage_master_data');
    const canManageUsers = permissions.includes('manage_users');
    const canManagePermissions = permissions.includes('manage_permissions');

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: LayoutGrid,
        },
        ...(canViewReports
            ? [
                  {
                      title: 'Laporan',
                      href: reportsIndex(),
                      icon: BarChart3,
                  },
              ]
            : []),
    ];

    const operationalNavItems: NavItem[] = [
        ...(canManageSales
            ? [
                  {
                      title: 'Penjualan',
                      href: salesIndex(),
                      icon: ShoppingCart,
                  },
              ]
            : []),
        ...(canManageCashFlows
            ? [
                  {
                      title: 'Arus Kas',
                      href: cashTransactionsIndex(),
                      icon: Wallet,
                  },
              ]
            : []),
        ...(canManageProducts
            ? [
                  {
                      title: 'Daftar Barang',
                      href: productsIndex(),
                      icon: Package,
                  },
              ]
            : []),
        ...(canManageStock
            ? [
                  {
                      title: 'Mutasi Stok',
                      href: stockMovementsIndex(),
                      icon: ArrowLeftRight,
                  },
              ]
            : []),
        ...(canManageReconciliation
            ? [
                  {
                      title: 'Tutup Buku',
                      href: reconciliationsIndex(),
                      icon: ClipboardCheck,
                  },
              ]
            : []),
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
                {operationalNavItems.length > 0 && (
                    <NavMain items={operationalNavItems} label="Operasional" />
                )}
                {canManageMasterData && (
                    <NavMain items={masterNavItems} label="Master Data" />
                )}
                {adminNavItems.length > 0 && (
                    <NavMain items={adminNavItems} label="Administrasi" />
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
