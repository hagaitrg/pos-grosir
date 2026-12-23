<?php

namespace App\Enums;

enum Permission: string
{
    case ManagePermissions = 'manage_permissions';
    case ManageUsers = 'manage_users';
    case ManageMasterData = 'manage_master_data';
    case ViewReports = 'view_reports';
    case ManageProducts = 'manage_products';
    case ManageStock = 'manage_stock';
    case ManageSales = 'manage_sales';
    case ManageCashFlows = 'manage_cash_flows';
    case ManageReconciliation = 'manage_reconciliation';

    /**
     * Get the Bahasa Indonesia display label for this permission.
     */
    public function label(): string
    {
        return match ($this) {
            self::ManagePermissions => 'Kelola Hak Akses',
            self::ManageUsers => 'Kelola User Admin',
            self::ManageMasterData => 'Kelola Master Data',
            self::ViewReports => 'Lihat Laporan',
            self::ManageProducts => 'Kelola Barang & Harga',
            self::ManageStock => 'Kelola Mutasi Stok',
            self::ManageSales => 'Catat & Void Penjualan',
            self::ManageCashFlows => 'Kelola Pemasukan & Pengeluaran Kas',
            self::ManageReconciliation => 'Kelola Tutup Buku Harian',
        };
    }

    /**
     * Get the Bahasa Indonesia description for this permission.
     */
    public function description(): string
    {
        return match ($this) {
            self::ManagePermissions => 'Mengatur izin akses yang dapat digunakan oleh role Admin.',
            self::ManageUsers => 'Menambah, mengubah, dan menonaktifkan akun Admin toko.',
            self::ManageMasterData => 'Mengelola kategori barang, satuan grosir, kategori kas, dan supplier.',
            self::ViewReports => 'Melihat ringkasan dashboard dan laporan harian, mingguan, bulanan, serta tahunan.',
            self::ManageProducts => 'Menambah, mengubah barang, satuan grosir, dan memperbarui harga beserta riwayatnya.',
            self::ManageStock => 'Mencatat stok masuk, stok keluar, dan penyesuaian stok barang.',
            self::ManageSales => 'Mencatat transaksi penjualan baru dan melakukan void transaksi dengan alasan.',
            self::ManageCashFlows => 'Mencatat pemasukan dan pengeluaran kas manual serta melakukan void dengan alasan.',
            self::ManageReconciliation => 'Melakukan pengecekan balance stok dan kas akhir hari serta tutup buku harian.',
        };
    }

    /**
     * Get the grouping label for displaying permissions in the UI.
     */
    public function group(): string
    {
        return match ($this) {
            self::ManagePermissions, self::ManageUsers, self::ManageMasterData => 'Administrasi Sistem',
            self::ViewReports, self::ManageProducts, self::ManageStock, self::ManageSales, self::ManageCashFlows, self::ManageReconciliation => 'Operasional & Laporan',
        };
    }

    /**
     * Get the default permissions assigned to the given role.
     *
     * @return list<self>
     */
    public static function defaultForRole(UserRole $role): array
    {
        return match ($role) {
            UserRole::SuperAdmin => self::cases(),
            UserRole::Admin => [
                self::ViewReports,
                self::ManageProducts,
                self::ManageStock,
                self::ManageSales,
                self::ManageCashFlows,
                self::ManageReconciliation,
            ],
        };
    }

    /**
     * Get the permissions that Super Admin may toggle for the Admin role.
     *
     * @return list<self>
     */
    public static function configurableForAdmin(): array
    {
        return array_values(array_filter(
            self::cases(),
            fn (self $permission): bool => $permission !== self::ManagePermissions,
        ));
    }
}
