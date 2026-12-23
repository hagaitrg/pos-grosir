# Rencana Pengembangan Fitur Inti — POS Grosir

Dokumen ini adalah cetak biru implementasi fitur inti **POS Grosir** (Laravel 13 + Inertia v3 React/TypeScript + Fortify + Wayfinder + Pest 4) sesuai aturan di `AGENTS.md`.

---

## Ringkasan Keputusan Bisnis Final

| Aspek | Keputusan | Dampak Arsitektur |
| :--- | :--- | :--- |
| **Role & Akses** | **Super Admin** (full config hak akses, kelola user Admin, CRUD master data) & **Admin** (lihat report, CRUD barang & harga, CRUD pemasukan & pengeluaran kas) | Enum `UserRole`, tabel `role_permissions`, `PermissionService`, `Gate::before` + `Policy` |
| **Registrasi Publik** | **Dimatikan** (`Features::registration()` off di `config/fortify.php`) | User Admin dibuat oleh Super Admin (otomatis terverifikasi), Super Admin awal dibuat lewat `php artisan pos:create-super-admin`, `RegistrationTest.php` disesuaikan |
| **Metode Pembayaran** | Hanya 2: **Tunai** (`cash`) & **Transfer Bank** (`bank_transfer`) | Enum `PaymentMethod` hanya `Cash` & `BankTransfer`; rekonsiliasi akhir hari memisahkan kas laci tunai vs saldo transfer bank; penjualan fase 1 lunas langsung |
| **Satuan Grosir (Multi-Satuan)** | Beragam per barang: `Pcs`, `1/2 Lusin` (6), `Lusin` (12), `Dus` (N sesuai barang) | Semua stok disimpan sebagai **integer satuan dasar terkecil** (mis. Pcs) — `1/2 Lusin` dimodelkan sebagai satuan dengan `conversion_factor = 6`, tanpa float; tabel `product_units` menyimpan harga jual grosir per satuan |
| **Mekanisme Koreksi** | **Void + Input Ulang** (tidak ada edit langsung untuk transaksi penjualan & kas yang sudah posted) | Tidak ada route `PUT/PATCH` pada `sales` maupun `cash-transactions`; koreksi selalu lewat `POST .../void` dengan `void_reason` & reversal stok otomatis |
| **Rekap & Dashboard** | Ringkasan **Hari Ini** (Penjualan, Pemasukan, Pengeluaran, Keuntungan) + **Total Pengeluaran per Hari, Minggu, Bulan, dan Tahun** | `ReportSummaryService` berbasis timezone `Asia/Jakarta` (WIB) dan query `whereBetween` (kompatibel SQLite & MySQL/PostgreSQL) |

---

## 1. Kondisi Project & Skema Database Eksisting

Berdasarkan pemeriksaan codebase saat ini:
- **Skema DB eksisting**: Baru berisi tabel bawaan Laravel Starter Kit + Fortify (`users`, `password_reset_tokens`, `sessions`, `cache`, `jobs`, `passkeys`, plus kolom `two_factor_*` di `users`).
- **Model**: Baru ada `App\Models\User` (belum memiliki kolom `role` dan `is_active`).
- **Konfigurasi yang perlu disesuaikan di Langkah 1**:
  1. `config/app.php`: `timezone` masih `UTC` (wajib diubah ke `Asia/Jakarta`) dan `locale` masih `en` (`id`).
  2. `config/fortify.php`: `Features::registration()` masih aktif (wajib dimatikan).
  3. `app/Providers/AppServiceProvider.php`: Sudah mengaktifkan `Date::use(CarbonImmutable::class)` dan `DB::prohibitDestructiveCommands(app()->isProduction())`.
  4. `app/Http/Middleware/HandleInertiaRequests.php`: Baru membagikan `auth.user` tanpa informasi role & daftar permission efektif.
  5. `routes/web.php`, `resources/js/pages/dashboard.tsx`, dan `resources/js/components/app-sidebar.tsx`: Masih berupa halaman placeholder bawaan.
  6. `phpunit.xml`: Menggunakan SQLite `:memory:` untuk test suite.

---

## 2. Rancangan Arsitektur

### 2.1 Skema Tabel Database

Semua nilai nominal uang disimpan dalam **Rupiah integer** (`unsignedBigInteger` atau `bigInteger` untuk nilai yang bisa positif/negatif seperti selisih atau profit).

#### 1. Perubahan Tabel `users` (Migration Alter)
- `role` (`string`, default `'admin'`, indexed) → cast ke `UserRole` (`super_admin` / `admin`)
- `is_active` (`boolean`, default `true`, indexed) → menonaktifkan akses user tanpa menghapus histori transaksinya

#### 2. Konfigurasi Hak Akses
- `role_permissions`:
  - `id`
  - `role` (`string`, indexed)
  - `permission` (`string`)
  - `allowed` (`boolean`, default `true`)
  - `updated_by` (FK nullable `users`)
  - `timestamps`
  - `unique(['role', 'permission'])`

#### 3. Master Data (CRUD Khusus Super Admin)
- `categories`: `id`, `name`, `slug` (unique), `description` (nullable), `is_active` (`boolean`), `timestamps`.
- `units`: `id`, `name` (mis. `Pcs`, `1/2 Lusin`, `Lusin`, `Dus`), `code` (unique, mis. `PCS`, `HALF_DOZEN`, `DOZEN`, `DUS`), `default_conversion_factor` (`unsignedInteger`, nullable/opsional sebagai preset di form, mis. `1`, `6`, `12`), `is_active` (`boolean`), `timestamps`.
- `cash_categories`: `id`, `name` (mis. `Penjualan`, `Kulakan Stok`, `Listrik & Air`, `Gaji Karyawan`, `Ongkos Kirim`, `Pemasukan Lain`), `type` (`string`: `in` / `out`), `affects_profit` (`boolean` — membedakan biaya operasional vs kulakan stok/aset), `is_system` (`boolean`), `is_active` (`boolean`), `timestamps`.
- `suppliers`: `id`, `name`, `phone` (nullable), `address` (nullable), `notes` (nullable), `is_active` (`boolean`), `timestamps`.

#### 4. Barang, Multi-Satuan, Riwayat Harga & Ledger Stok
- `products`:
  - `id`
  - `sku` (`string`, unique)
  - `name` (`string`)
  - `category_id` (FK `categories`)
  - `base_unit_id` (FK `units` — satuan terkecil penyimpan stok, mis. `Pcs`)
  - `base_cost_price` (`unsignedBigInteger` — harga beli/HPP per 1 satuan dasar)
  - `stock` (`integer`, default `0` — saldo cepat dalam satuan dasar; selalu di-update atomik dengan `lockForUpdate()`)
  - `min_stock` (`integer`, default `0` — batas peringatan stok minimum dalam satuan dasar)
  - `is_active` (`boolean`, default `true`)
  - `created_by` (FK `users`), `updated_by` (FK `users`)
  - `timestamps`
- `product_units`:
  - `id`
  - `product_id` (FK `products`)
  - `unit_id` (FK `units`)
  - `conversion_factor` (`unsignedInteger` — jumlah satuan dasar per 1 satuan ini, mis. `Pcs = 1`, `1/2 Lusin = 6`, `Lusin = 12`, `Dus = 24`)
  - `selling_price` (`unsignedBigInteger` — harga jual grosir khusus untuk satuan ini)
  - `is_base` (`boolean`, default `false` — tepat 1 record per produk dengan `conversion_factor = 1`)
  - `is_default_sale` (`boolean`, default `false`)
  - `is_active` (`boolean`, default `true`)
  - `timestamps`
  - `unique(['product_id', 'unit_id'])`
- `product_price_histories` *(immutable / append-only)*:
  - `id`
  - `product_id` (FK `products`)
  - `product_unit_id` (FK nullable `product_units` — diisi bila perubahan menyangkut harga jual satuan tertentu, null bila perubahan `base_cost_price`)
  - `unit_name_snapshot` (`string`)
  - `old_cost_price` (`unsignedBigInteger`, nullable)
  - `new_cost_price` (`unsignedBigInteger`, nullable)
  - `old_selling_price` (`unsignedBigInteger`, nullable)
  - `new_selling_price` (`unsignedBigInteger`, nullable)
  - `reason` (`string`, nullable)
  - `changed_by` (FK `users`)
  - `created_at` (`timestamp`)
- `stock_movements` *(immutable / append-only ledger, selalu dalam satuan dasar)*:
  - `id`
  - `product_id` (FK `products`)
  - `type` (`string`: `in`, `out`, `adjustment`, `void_reversal`)
  - `input_unit_name` (`string` — mis. `Dus` saat kulakan atau `1/2 Lusin` saat penjualan)
  - `input_quantity` (`integer` — jumlah dalam satuan input sebelum konversi, bertanda +/-)
  - `conversion_factor` (`unsignedInteger` — faktor konversi saat kejadian)
  - `quantity_delta` (`integer` — `input_quantity * conversion_factor` dalam satuan dasar)
  - `stock_before` (`integer`), `stock_after` (`integer`)
  - `base_unit_cost` (`unsignedBigInteger` — HPP per satuan dasar saat mutasi terjadi)
  - `supplier_id` (FK nullable `suppliers` — untuk barang masuk dari supplier)
  - `reference_type` & `reference_id` (nullable polymorphic ke `sales` / void / koreksi)
  - `notes` (`string`, nullable)
  - `occurred_at` (`timestamp`, indexed)
  - `created_by` (FK `users`)
  - `timestamps`

#### 5. Penjualan & Arus Kas (Audit-Friendly Ledger)
- `sales`:
  - `id`
  - `invoice_number` (`string`, unique, mis. `INV-20261217-0001`)
  - `sold_at` (`timestamp`, indexed)
  - `customer_name` (`string`, nullable)
  - `payment_method` (`string`: `cash` | `bank_transfer`)
  - `status` (`string`: `completed` | `voided`, indexed)
  - `subtotal` (`unsignedBigInteger`)
  - `discount` (`unsignedBigInteger`, default `0`)
  - `total` (`unsignedBigInteger`)
  - `total_cost` (`unsignedBigInteger` — total HPP snapshot)
  - `gross_profit` (`bigInteger` — `total - total_cost`)
  - `notes` (`string`, nullable)
  - `created_by` (FK `users`)
  - `voided_at` (`timestamp`, nullable)
  - `voided_by` (FK nullable `users`)
  - `void_reason` (`string`, nullable)
  - `timestamps`
- `sale_items`:
  - `id`
  - `sale_id` (FK `sales`)
  - `product_id` (FK `products`)
  - `product_unit_id` (FK nullable `product_units`)
  - `product_name_snapshot` (`string`)
  - `unit_name_snapshot` (`string`, mis. `1/2 Lusin`)
  - `conversion_factor_snapshot` (`unsignedInteger`, mis. `6`)
  - `quantity` (`unsignedInteger` — jumlah satuan yang dibeli)
  - `base_quantity` (`unsignedInteger` — `quantity * conversion_factor_snapshot` yang memotong `products.stock`)
  - `base_unit_cost_snapshot` (`unsignedBigInteger` — HPP per 1 satuan dasar saat terjual)
  - `unit_price_snapshot` (`unsignedBigInteger` — harga jual per 1 satuan yang dibeli saat terjual)
  - `subtotal` (`unsignedBigInteger` — `quantity * unit_price_snapshot`)
  - `total_cost` (`unsignedBigInteger` — `base_quantity * base_unit_cost_snapshot`)
  - `profit` (`bigInteger` — `subtotal - total_cost`)
  - `timestamps`
- `cash_transactions`:
  - `id`
  - `code` (`string`, unique, mis. `KAS-20261217-0001`)
  - `type` (`string`: `in` | `out`, indexed)
  - `cash_category_id` (FK `cash_categories`)
  - `payment_method` (`string`: `cash` | `bank_transfer`, indexed)
  - `amount` (`unsignedBigInteger`)
  - `status` (`string`: `posted` | `voided`, indexed)
  - `reference_type` & `reference_id` (nullable polymorphic — otomatis terisi jika berasal dari `Sale` sehingga tidak double-count)
  - `description` (`string`)
  - `transacted_at` (`timestamp`, indexed)
  - `created_by` (FK `users`)
  - `voided_at` (`timestamp`, nullable)
  - `voided_by` (FK nullable `users`)
  - `void_reason` (`string`, nullable)
  - `timestamps`

#### 6. Rekonsiliasi / Balance Check Akhir Hari (End-of-Day)
- `daily_reconciliations`:
  - `id`
  - `business_date` (`date`, unique — tanggal operasional WIB)
  - `opening_cash` (`bigInteger` — kas tunai awal laci)
  - `expected_cash_in` (`unsignedBigInteger` — total kas masuk metode `cash`)
  - `expected_cash_out` (`unsignedBigInteger` — total kas keluar metode `cash`)
  - `expected_closing_cash` (`bigInteger` — `opening_cash + expected_cash_in - expected_cash_out`)
  - `actual_closing_cash` (`bigInteger` — hitung fisik uang tunai di laci)
  - `cash_difference` (`bigInteger` — `actual_closing_cash - expected_closing_cash`)
  - `bank_in` (`unsignedBigInteger` — rekap uang masuk metode `bank_transfer` hari tersebut)
  - `bank_out` (`unsignedBigInteger` — rekap uang keluar metode `bank_transfer` hari tersebut)
  - `status` (`string`: `balanced` | `over` | `short`)
  - `notes` (`string`, nullable)
  - `closed_by` (FK `users`)
  - `closed_at` (`timestamp`)
  - `timestamps`

---

### 2.2 Model, Action & Service Class

- **Models** (`app/Models/`):
  `User`, `RolePermission`, `Category`, `Unit`, `CashCategory`, `Supplier`, `Product`, `ProductUnit`, `ProductPriceHistory`, `StockMovement`, `Sale`, `SaleItem`, `CashTransaction`, `DailyReconciliation`.
- **Services & Actions** (`app/Services/` & `app/Actions/`):
  - `app/Services/PermissionService.php` — cek permission efektif per role (dengan cache invalidation saat Super Admin ubah konfigurasi) & sync default permissions.
  - `app/Actions/Products/SaveProductWithUnitsAction.php` — simpan/update produk beserta daftar `product_units` dan pencatatan awal `ProductPriceHistory`.
  - `app/Actions/Products/UpdateProductPricingAction.php` — update `base_cost_price` dan/atau `product_units.selling_price` dalam `DB::transaction()` + otomatis catat `ProductPriceHistory`.
  - `app/Actions/Stock/RecordStockMovementAction.php` — konversi `input_quantity * conversion_factor`, bungkus `DB::transaction()` + `lockForUpdate()` pada `Product`, validasi stok cukup, update `products.stock`, catat `StockMovement`.
  - `app/Actions/Sales/CreateSaleAction.php` — validasi `product_units` milik produk & aktif, lock semua `Product` terkait (urut `product_id` ascending untuk anti-deadlock), validasi stok dalam satuan dasar, buat `Sale` + `SaleItem` (snapshot penuh), catat `StockMovement` (`out`), dan otomatis catat `CashTransaction` (`in`).
  - `app/Actions/Sales/VoidSaleAction.php` — tandai `Sale` menjadi `voided` (+ alasan & user), buat `StockMovement` (`void_reversal`), dan void `CashTransaction` yang terhubung.
  - `app/Actions/Cash/RecordCashTransactionAction.php` & `VoidCashTransactionAction.php` — catat & void kas manual (menolak void kas yang sumbernya dari `Sale`).
  - `app/Services/ReportSummaryService.php` — hitung metrik **Hari Ini** (penjualan, pemasukan, pengeluaran, keuntungan kotor & bersih) serta agregasi **pengeluaran dan rekap per hari, minggu, bulan, dan tahun** (WIB).
  - `app/Services/DailyReconciliationService.php` — hitung balance stok & kas tunai vs transfer bank untuk suatu `business_date`, tentukan status `balanced`/`over`/`short`, dan tutup buku harian.

---

### 2.3 PHP Backed Enum (`app/Enums/`, Key `TitleCase`)

1. `UserRole` (`string`): `SuperAdmin = 'super_admin'`, `Admin = 'admin'`
2. `Permission` (`string`): `ManagePermissions = 'manage_permissions'`, `ManageUsers = 'manage_users'`, `ManageMasterData = 'manage_master_data'`, `ViewReports = 'view_reports'`, `ManageProducts = 'manage_products'`, `ManageStock = 'manage_stock'`, `ManageSales = 'manage_sales'`, `ManageCashFlows = 'manage_cash_flows'`, `ManageReconciliation = 'manage_reconciliation'`
3. `StockMovementType` (`string`): `In = 'in'`, `Out = 'out'`, `Adjustment = 'adjustment'`, `VoidReversal = 'void_reversal'`
4. `CashFlowType` (`string`): `In = 'in'`, `Out = 'out'`
5. `PaymentMethod` (`string`): `Cash = 'cash'`, `BankTransfer = 'bank_transfer'` *(hanya Tunai dan Transfer Bank)*
6. `TransactionStatus` (`string`): `Completed = 'completed'`, `Voided = 'voided'`
7. `CashTransactionStatus` (`string`): `Posted = 'posted'`, `Voided = 'voided'`
8. `ReconciliationStatus` (`string`): `Balanced = 'balanced'`, `Over = 'over'`, `Short = 'short'`

---

### 2.4 Policy & Otorisasi

- `Gate::before` di `AppServiceProvider`: jika user aktif dan `role === UserRole::SuperAdmin`, otomatis diizinkan untuk seluruh konfigurasi & aksi operasional (kecuali proteksi self-lockout pada penghapusan/penonaktifan diri sendiri atau Super Admin terakhir).
- Middleware `EnsureUserIsActive` pada seluruh route terautentikasi untuk memblokir user yang dinonaktifkan.
- `Policy` (`app/Policies/`) menggunakan `PermissionService`:
  - `RolePermissionPolicy`: khusus `SuperAdmin` (`ManagePermissions`).
  - `UserPolicy`: khusus `SuperAdmin` (`ManageUsers`), melarang menonaktifkan/menghapus diri sendiri atau Super Admin terakhir.
  - `CategoryPolicy`, `UnitPolicy`, `CashCategoryPolicy`, `SupplierPolicy`: `viewAny`/`view` diizinkan untuk semua user aktif (keperluan dropdown transaksi/barang), sedangkan `create`/`update`/`delete` khusus `SuperAdmin` (`ManageMasterData`).
  - `ProductPolicy`: `ManageProducts` (default aktif untuk Admin & Super Admin).
  - `StockMovementPolicy`: `ManageStock` (default aktif untuk Admin & Super Admin).
  - `SalePolicy`: `ManageSales` (default aktif untuk Admin & Super Admin, termasuk `void`).
  - `CashTransactionPolicy`: `ManageCashFlows` (default aktif untuk Admin & Super Admin, termasuk `void`, dengan guard tambahan tidak boleh void transaksi kas milik `Sale` secara terpisah).
  - `DailyReconciliationPolicy` & Gate `view-reports`: `ManageReconciliation` / `ViewReports`.

---

### 2.5 Rancangan Route (`routes/web.php`)

Seluruh route di bawah middleware `['auth', 'verified', 'active']` dan diakses di frontend via helper Wayfinder (`@/actions/` atau `@/routes/`):

- **Dashboard**:
  - `GET /dashboard` → `DashboardController@index` (`dashboard`)
- **Operasional Barang, Stok, Penjualan, Kas & Laporan (Admin & Super Admin sesuai permission)**:
  - `GET /products`, `GET /products/create`, `POST /products`, `GET /products/{product}/edit`, `PUT /products/{product}`, `DELETE /products/{product}` → `ProductController` (`products.*`)
  - `GET /products/{product}/price-histories` → `ProductPriceHistoryController@index` (`products.price-histories.index`)
  - `GET /stock-movements`, `POST /stock-movements` → `StockMovementController` (`stock-movements.*`)
  - `GET /sales`, `GET /sales/create`, `POST /sales`, `GET /sales/{sale}` → `SaleController` (`sales.*`)
  - `POST /sales/{sale}/void` → `VoidSaleController` (`sales.void`) *(tidak ada route edit/update pada `sales`)*
  - `GET /cash-transactions`, `POST /cash-transactions` → `CashTransactionController` (`cash-transactions.*`)
  - `POST /cash-transactions/{cashTransaction}/void` → `VoidCashTransactionController` (`cash-transactions.void`) *(tidak ada route edit/update pada `cash-transactions`)*
  - `GET /reports` → `ReportController@index` (`reports.index` — filter harian, mingguan, bulanan, tahunan)
  - `GET /reconciliations`, `POST /reconciliations` → `DailyReconciliationController` (`reconciliations.*`)
- **Konfigurasi & Master Data (Khusus Super Admin)**:
  - `GET /admin/permissions`, `PUT /admin/permissions` → `RolePermissionController` (`admin.permissions.*`)
  - `GET /admin/users`, `POST /admin/users`, `PUT /admin/users/{user}`, `PATCH /admin/users/{user}/toggle-active` → `UserManagementController` (`admin.users.*`)
  - `resource` `/master/categories`, `/master/units`, `/master/cash-categories`, `/master/suppliers` → `Master\*Controller` (`master.*`)

---

### 2.6 Artisan Command (`app/Console/Commands/`)

1. `pos:create-super-admin` — membuat akun Super Admin secara interaktif atau lewat opsi CLI (`--name=`, `--email=`, `--password=`) agar siap untuk environment production saat registrasi publik dimatikan.
2. `pos:check-balance {--date=}` — memeriksa ringkasan balance stok dan balance kas (Tunai & Transfer Bank) pada tanggal tertentu (default hari ini WIB) langsung di terminal.
3. `pos:verify-stock-ledger` — mengaudit kesesuaian `products.stock` terhadap `SUM(stock_movements.quantity_delta)` untuk seluruh barang agar ketidaksinkronan terdeteksi lebih awal.

---

## 3. Checklist Langkah Pengerjaan Bertahap

Setiap langkah di bawah wajib diakhiri dengan pengecekan: `php artisan test --compact`, `vendor/bin/pint --dirty --format agent`, `composer types:check`, serta `npm run types:check` & `npm run check` (bila menyentuh frontend).

### Langkah 1 — Fondasi Timezone, Matikan Register Publik, Role & Sistem Hak Akses
- [x] Ubah `timezone` ke `Asia/Jakarta` dan `locale` ke `id` di `config/app.php`.
- [x] Nonaktifkan `Features::registration()` di `config/fortify.php` serta sesuaikan test autentikasi terkait (`tests/Feature/Auth/RegistrationTest.php` agar route `/register` tidak terbuka publik).
- [x] Buat migration penambahan kolom `role` dan `is_active` pada tabel `users`, serta tabel `role_permissions`.
- [x] Buat Enum `UserRole` & `Permission`, model `RolePermission`, update model `User` + `UserFactory` (state `superAdmin()`, `admin()`, `inactive()`).
- [x] Buat `PermissionService`, `Gate::before` di `AppServiceProvider`, middleware `EnsureUserIsActive`, dan `RolePermissionPolicy`.
- [x] Bagikan `auth.permissions` dan `auth.user.role` di `HandleInertiaRequests` serta lengkapi tipe TypeScript di `resources/js/types/auth.ts`.
- [x] Buat command `pos:create-super-admin` dan `RolePermissionSeeder` / `DatabaseSeeder` untuk akun awal & default permission.
- [x] Buat UI konfigurasi hak akses (`GET /admin/permissions`, `PUT /admin/permissions`) khusus Super Admin dengan `RolePermissionController` + `FormRequest`.
- [x] **Test Pest**:
  - Super Admin memiliki akses penuh.
  - Admin hanya memiliki permission sesuai konfigurasi `role_permissions`.
  - Perubahan toggle permission oleh Super Admin langsung berlaku untuk Admin.
  - Admin ditolak (`403`) saat mencoba buka/ubah `/admin/permissions`.
  - User dengan `is_active = false` diblokir oleh middleware.
  - Route `/register` mengembalikan `404` / nonaktif, dan `pos:create-super-admin` berhasil membuat Super Admin.

### Langkah 2 — Manajemen User Admin & Master Data (Super Admin Only)
- [x] Buat migration, Model, Factory, Seeder, Policy, FormRequest, dan Controller untuk `Category`, `Unit`, `CashCategory`, dan `Supplier`.
- [x] Buat `UserManagementController` + `UserPolicy` + `FormRequest` (`StoreAdminUserRequest`, `UpdateAdminUserRequest`) agar Super Admin bisa membuat/edit/nonaktifkan user Admin (dengan proteksi anti self-deactivation & Super Admin terakhir).
- [x] Buat halaman Inertia React untuk Manajemen User (`/admin/users`) dan Master Data (`/master/categories`, `/master/units`, `/master/cash-categories`, `/master/suppliers`), plus perbarui navigasi `app-sidebar.tsx` sesuai permission.
- [x] **Test Pest**:
  - Super Admin dapat CRUD user Admin dan seluruh master data.
  - Admin ditolak (`403`) saat mengakses endpoint CRUD user maupun create/update/delete master data.
  - Super Admin tidak dapat menonaktifkan akunnya sendiri atau Super Admin terakhir.
  - Validasi kode unik satuan (`units.code`), slug kategori, dan validasi Bahasa Indonesia bekerja.

### Langkah 3 — CRUD Barang, Multi-Satuan Grosir, Riwayat Harga & Mutasi Stok
- [x] Buat migration & Model + Factory untuk `Product`, `ProductUnit`, `ProductPriceHistory`, dan `StockMovement`.
- [x] Buat Enum `StockMovementType` (`In`, `Out`, `Adjustment`, `VoidReversal`).
- [x] Implementasikan `SaveProductWithUnitsAction`, `UpdateProductPricingAction`, dan `RecordStockMovementAction` (`DB::transaction()` + `lockForUpdate()`, konversi satuan ke satuan dasar integer).
- [x] Buat `ProductPolicy`, `StockMovementPolicy`, FormRequest, dan Controller (`ProductController`, `ProductPriceHistoryController`, `StockMovementController`).
- [x] Buat halaman Inertia React untuk Daftar Barang & Multi-Satuan (`Pcs`, `1/2 Lusin`, `Lusin`, `Dus`), Form Perubahan Harga + Riwayat Harga, serta Form Stok Masuk/Penyesuaian.
- [x] **Test Pest**:
  - Admin & Super Admin bisa tambah/ubah barang dengan multi-satuan (mis. `Pcs = 1`, `1/2 Lusin = 6`, `Lusin = 12`, `Dus = 24`).
  - Perubahan `base_cost_price` atau `product_units.selling_price` otomatis mencatat `ProductPriceHistory` beserta pelaku & alasan.
  - Stok masuk dalam satuan `Dus` (`2 Dus * 24`) menambah `products.stock` sebanyak `+48` satuan dasar.
  - Penyesuaian/keluar stok melebihi saldo yang tersedia ditolak dan tidak meninggalkan mutasi parsial.
  - User tanpa permission `ManageProducts` / `ManageStock` mendapat `403`.

### Langkah 4 — Pencatatan Penjualan & Integrasi Otomatis Stok + Kas (Void + Input Ulang)
- [ ] Buat migration & Model + Factory untuk `Sale`, `SaleItem`, dan `CashTransaction` (termasuk tabel enum `PaymentMethod`, `TransactionStatus`, `CashTransactionStatus`, `CashFlowType`).
- [ ] Implementasikan `CreateSaleAction` (lock semua produk terurut ID ascending, validasi stok dasar cukup, hitung subtotal/HPP/profit dari snapshot satuan saat transaksi, catat `StockMovement` `out`, catat `CashTransaction` `in`).
- [ ] Implementasikan `VoidSaleAction` (tandai `voided` + alasan, kembalikan stok lewat `StockMovement` `void_reversal`, tandai `CashTransaction` terkait menjadi `voided`).
- [ ] Buat `SalePolicy`, FormRequest, `SaleController` (`index`, `create`, `store`, `show`), dan `VoidSaleController` (`__invoke`).
- [ ] Buat UI Kasir/Penjualan di React (pilih barang + pilih satuan `Pcs` / `1/2 Lusin` / `Lusin` / `Dus`, pilih metode bayar `Tunai` atau `Transfer Bank`, halaman detail nota & tombol Void dengan input alasan).
- [ ] **Test Pest**:
  - Penjualan multi-satuan (mis. 1 `1/2 Lusin` + 2 `Pcs`) memotong stok dasar tepat `8 Pcs`, menyimpan snapshot harga & HPP, dan otomatis membuat 1 `CashTransaction` tipe `in`.
  - Mengubah harga jual/HPP master barang setelah penjualan **tidak** mengubah `total_cost` maupun `gross_profit` penjualan lama.
  - Jika salah satu item di keranjang stoknya kurang, seluruh transaksi rollback (stok, nota, dan kas tidak tersimpan sebagian).
  - Void penjualan mengembalikan stok lewat `void_reversal`, me-void kas terkait, dan menolak void ganda pada nota yang sudah `voided`.
  - Metode bayar di luar `cash` / `bank_transfer` ditolak validasi.

### Langkah 5 — CRUD Pemasukan & Pengeluaran Kas (Void + Input Ulang)
- [ ] Implementasikan `RecordCashTransactionAction` dan `VoidCashTransactionAction` (dengan guard keras: transaksi kas yang `reference_type` mengarah ke `Sale` tidak dapat di-void langsung dari menu Kas).
- [ ] Buat `CashTransactionPolicy`, FormRequest (`StoreCashTransactionRequest`, `VoidCashTransactionRequest`), `CashTransactionController`, dan `VoidCashTransactionController`.
- [ ] Buat halaman Inertia React untuk Arus Kas (filter masuk/keluar, metode Tunai/Transfer Bank, kategori kas, badge status `Posted`/`Voided`, tombol tambah & void dengan alasan).
- [ ] **Test Pest**:
  - Admin & Super Admin bisa mencatat pemasukan manual dan pengeluaran (operasional vs kulakan stok) dalam integer Rupiah > 0.
  - Void kas manual berhasil mencatat `voided_at`, `voided_by`, `void_reason` tanpa menghapus record.
  - Upaya void transaksi kas yang berasal dari `Sale` lewat menu kas ditolak.
  - Tidak ada route edit/update pada transaksi kas yang sudah posted.

### Langkah 6 — Dashboard & Rekap Periode (Hari, Minggu, Bulan, Tahun)
- [ ] Implementasikan `ReportSummaryService` untuk menghitung:
  - **Ringkasan Hari Ini (WIB)**: Penjualan hari ini, Pemasukan hari ini, Pengeluaran hari ini, dan Keuntungan hari ini (`Laba Kotor Penjualan + Pemasukan Lain yang Affects Profit - Pengeluaran Operasional yang Affects Profit`).
  - **Total Pengeluaran per Periode**: Hari ini, Minggu ini, Bulan ini, dan Tahun ini (serta breakdown Tunai vs Transfer Bank dan kategori pengeluaran).
  - **Laporan Periode (`/reports`)**: filter harian, mingguan, bulanan, tahunan atau rentang tanggal custom + rincian penjualan, arus kas, dan mutasi stok.
- [ ] Bangun `DashboardController` & `ReportController`, perbarui `resources/js/pages/dashboard.tsx` dan buat `resources/js/pages/reports/index.tsx`.
- [ ] **Test Pest**:
  - Perhitungan penjualan, pemasukan, pengeluaran, dan keuntungan hari ini akurat tanpa double-count kas penjualan.
  - Kulakan stok memengaruhi total **Pengeluaran** kas hari/minggu/bulan/tahun, tetapi tidak mengurangi **Keuntungan** operasional secara keliru.
  - Transaksi dengan status `voided` tidak masuk ke total penjualan, pemasukan, pengeluaran, maupun keuntungan.
  - Pengujian batas waktu WIB (mis. `23:55 WIB` vs `00:05 WIB`) masuk ke hari, minggu, bulan, dan tahun yang benar.

### Langkah 7 — Rekonsiliasi / Balance Check Akhir Hari (End-of-Day) & Command Audit
- [ ] Buat migration & Model + Factory untuk `DailyReconciliation` serta Enum `ReconciliationStatus` (`Balanced`, `Over`, `Short`).
- [ ] Implementasikan `DailyReconciliationService` (hitung balance stok per barang + hitung balance kas tunai `Kas Awal + Masuk Tunai - Keluar Tunai` vs fisik laci, plus ringkasan Transfer Bank).
- [ ] Buat `DailyReconciliationPolicy`, FormRequest, `DailyReconciliationController`, dan UI Tutup Buku Harian (`/reconciliations`).
- [ ] Buat Artisan command `pos:check-balance` dan `pos:verify-stock-ledger`.
- [ ] Tambahkan proteksi agar transaksi/void pada `business_date` yang sudah tutup buku ditolak untuk Admin (atau hanya diizinkan oleh Super Admin dengan catatan audit).
- [ ] **Test Pest**:
  - Perhitungan balance kas menghasilkan status `balanced` (selisih `0`), `over` (selisih `+`), dan `short` (selisih `-`).
  - Mutasi transfer bank tidak mengacaukan perhitungan kas fisik laci tunai.
  - Tutup buku ganda pada tanggal yang sama ditolak.
  - Command `pos:check-balance` dan `pos:verify-stock-ledger` berjalan sukses dan mendeteksi anomali bila ada.

---

## 4. Kasus Tepi (Edge Cases) yang Wajib Diwaspadai

1. **Multi-Satuan `1/2 Lusin` Tanpa Bilangan Desimal (Float)**:
   - Jangan pernah menyimpan stok sebagai `0.5` Lusin. Semua stok disimpan dalam satuan dasar terkecil (`Pcs`), sehingga `1/2 Lusin` dimodelkan sebagai `unit` tersendiri dengan `conversion_factor = 6`.
   - Saat kulakan barang dalam satuan `Dus` (mis. beli `1 Dus` isi `24 Pcs` seharga `Rp 240.000`), pastikan `base_cost_price` per `Pcs` adalah integer (`Rp 10.000`), dan jika total harga beli dibagi isi dus ada sisa pembulatan, tampilkan HPP per satuan dasar secara eksplisit di form agar tidak ada selisih diam-diam.
2. **Double-Counting Pemasukan & Salah Hitung Keuntungan**:
   - Karena penjualan otomatis membuat record `cash_transactions` (`type = in`), ringkasan **Pemasukan** harus bersumber dari `cash_transactions` (`status = posted`) saja — jangan menjumlahkan `sales.total + cash_transactions.amount`.
   - **Pengeluaran kulakan stok vs biaya operasional**: Pengeluaran untuk kulakan stok (`affects_profit = false`) tetap wajib masuk ke metrik **Total Pengeluaran** (harian/mingguan/bulanan/tahun) dan arus kas keluar, tetapi **tidak boleh** langsung memotong **Keuntungan Hari Ini** karena HPP-nya sudah diperhitungkan saat barang terjual (`total - total_cost`).
3. **Race Condition & Deadlock Saat Checkout Bersamaan**:
   - Jika 2 transaksi menjual produk yang sama secara bersamaan, wajib gunakan `DB::transaction()` + `lockForUpdate()`.
   - Saat 1 nota memiliki beberapa item barang, **urutkan `product_id` secara ascending sebelum melakukan `lockForUpdate()`** untuk mencegah *deadlock*.
4. **Pemisahan Tunai vs Transfer Bank di Rekonsiliasi Akhir Hari**:
   - Uang masuk via `bank_transfer` tidak masuk ke laci kasir fisik. Jika digabung ke kas fisik, saat hitung uang laci di akhir hari akan selalu terbaca *kurang*. `daily_reconciliations` wajib memisahkan perhitungan laci tunai dari total mutasi transfer bank.
5. **Void Konsisten & Anti-Bypass**:
   - Karena mekanisme koreksi adalah **Void + Input Ulang**, `cash_transactions` yang otomatis lahir dari `Sale` tidak boleh di-void dari menu Kas — harus lewat **Void Penjualan** agar stok dan omzet ikut terbalik serentak.
   - Pastikan void tidak bisa dilakukan dua kali pada record yang sama (`lockForUpdate()` + cek status sebelum void).
6. **Batas Hari WIB & Kompatibilitas SQLite vs MySQL/PostgreSQL**:
   - Pastikan `config/app.php` memakai `'timezone' => 'Asia/Jakarta'`.
   - Untuk agregasi hari/minggu/bulan/tahun, hitung batas `CarbonImmutable` (`startOfDay()`, `endOfDay()`, `startOfWeek()`, `startOfMonth()`, `startOfYear()`) di PHP lalu filter memakai `whereBetween(...)` — hindari fungsi SQL spesifik vendor seperti `YEARWEEK()` atau `DATE_FORMAT()` agar query identik di SQLite (test) maupun MySQL/PostgreSQL (production).
7. **Dampak Mematikan Registrasi Publik**:
   - Menonaktifkan `Features::registration()` di `config/fortify.php` akan membuat test bawaan starter kit (`tests/Feature/Auth/RegistrationTest.php`) gagal jika tidak ikut diperbarui. Test tersebut harus diubah untuk memverifikasi bahwa registrasi publik memang tertutup, dan Super Admin wajib punya proteksi agar tidak bisa menonaktifkan dirinya sendiri atau Super Admin terakhir.
