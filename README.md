# POS Grosir

Aplikasi **Point of Sale (POS), manajemen stok multi-satuan, pencatatan arus kas, dan rekonsiliasi akhir hari (*end-of-day balance check*)** untuk usaha grosir — dibangun dengan **Laravel 13**, **Inertia v3**, **React 19**, **TypeScript**, dan **Tailwind CSS v4**.

Seluruh antarmuka menggunakan Bahasa Indonesia operasional toko dengan tema visual **Warm Ledger Pastel** yang tenang, ramah mata, dan bebas *AI slop* (nominal & stok selalu sejajar dengan `tabular-nums`, warna pastel semantik, serta mendukung mode terang dan gelap).

![Laravel 13](https://img.shields.io/badge/Laravel-13.x-FF2D20?style=flat-square&logo=laravel&logoColor=white)
![PHP 8.3+](https://img.shields.io/badge/PHP-8.3+-777BB4?style=flat-square&logo=php&logoColor=white)
![Inertia v3](https://img.shields.io/badge/Inertia.js-v3-9553E9?style=flat-square)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Pest 4](https://img.shields.io/badge/Tests-100%20passed-2D6A5C?style=flat-square)

---

## Showcase Tampilan Aplikasi

### Dashboard Operasional (WIB)

Ringkasan **Penjualan**, **Pemasukan**, **Pengeluaran**, dan **Keuntungan Hari Ini**, perbandingan **Total Pengeluaran per Periode** (*Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini*), distribusi kategori pengeluaran bulanan, peringatan stok menipis, serta aktivitas penjualan & arus kas terbaru.

![Dashboard POS Grosir](docs/screenshots/dashboard.png)

### Laporan & Rekap Periode

Filter fleksibel **Harian**, **Mingguan** (Senin–Minggu), **Bulanan**, **Tahunan**, dan **Rentang Tanggal Custom** berbasis zona waktu `Asia/Jakarta` (WIB), lengkap dengan pemisahan metode bayar **Tunai** vs **Transfer Bank**, komposisi laba operasional vs kulakan stok (*non-laba*), serta tab aktivitas *Penjualan*, *Arus Kas*, dan *Mutasi Stok*.

![Laporan dan Rekap Periode POS Grosir](docs/screenshots/reports.png)

### Tutup Buku & Rekonsiliasi Akhir Hari (*End-of-Day*)

Pengecekan matematis **Balance Kas Fisik Laci Tunai** yang terpisah dari mutasi **Transfer Bank**, tabel **Balance Stok Harian** dengan status sinkronisasi ledger otomatis, serta penguncian tanggal yang sudah ditutup buku.

![Tutup Buku dan Rekonsiliasi Harian POS Grosir](docs/screenshots/reconciliations.png)

---

## Fitur Utama

1. **Role & Hak Akses Dinamis (Registrasi Publik Ditutup)**
   - Dua role: **Super Admin** (akses penuh, kelola user Admin, master data, & koreksi tanggal tertutup) dan **Admin** (operasional toko).
   - Registrasi publik dinonaktifkan; akun Admin dibuat dari menu **Manajemen User** dan izin fiturnya dapat dinyalakan/dimatikan secara dinamis dari menu **Hak Akses**.
   - Dilengkapi proteksi anti *self-deactivation* dan anti penonaktifan Super Admin terakhir.

2. **Master Data (Khusus Super Admin)**
   - **Kategori Barang**, **Satuan Grosir** (`Pcs`, `1/2 Lusin`, `Lusin`, `Dus`, dll.), **Kategori Kas** (*Operasional* vs *Non-Laba / Kulakan Stok*), dan **Supplier**.

3. **Barang Multi-Satuan & Riwayat Perubahan Harga**
   - Satu barang mendukung banyak satuan jual dengan faktor konversi integer ke satuan dasar terkecil (mis. `Pcs = 1`, `1/2 Lusin = 6`, `Lusin = 12`, `Dus = 24`) — **tanpa angka desimal / float**.
   - Setiap perubahan HPP dasar maupun harga jual otomatis tercatat di **Riwayat Harga** beserta pelaku, waktu WIB, dan alasan.

4. **Ledger Mutasi Stok Atomik**
   - Mencatat barang masuk (*kulakan*), barang keluar non-penjualan, penyesuaian stok opname, dan *void reversal*.
   - Setiap mutasi dibungkus `DB::transaction()` dan `lockForUpdate()` untuk mencegah stok minus tak terduga dan *race condition*.

5. **Penjualan Grosir & Koreksi *Void + Input Ulang***
   - Mendukung beberapa baris barang dengan satuan berbeda dalam satu nota (termasuk barang yang sama dalam satuan berbeda, mis. `1 × 1/2 Lusin` + `2 × Pcs` = `-8 Pcs`).
   - Metode pembayaran: **Tunai** (`cash`) dan **Transfer Bank** (`bank_transfer`).
   - Otomatis menyimpan *snapshot* harga & HPP saat transaksi, memotong stok, dan mencatat arus kas masuk.
   - Nota tersimpan bersifat **immutable** (tidak dapat diedit/dihapus); koreksi dilakukan melalui mekanisme **Void Penjualan** (stok & kas terkait otomatis dibatalkan serentak) lalu **Input Ulang**.

6. **Arus Kas Manual (Pemasukan & Pengeluaran)**
   - Mencatat pemasukan lain, biaya operasional (*listrik, gaji, ongkir*), dan pengeluaran kulakan stok (*Non-Laba*).
   - Transaksi kas yang berasal dari penjualan dilindungi dari *void* langsung di menu Kas (harus melalui detail nota penjualan agar stok dan kas selalu sinkron).

7. **Tutup Buku Harian & Command Audit CLI**
   - Menghitung `Kas Awal + Masuk Tunai − Keluar Tunai = Kas Seharusnya` terpisah dari mutasi rekening bank, lalu menandai status **Balance**, **Lebih**, atau **Kurang**.
   - Menghitung balance stok harian per barang: `Stok Awal + Masuk − Keluar ± Penyesuaian + Void = Stok Akhir`.
   - Tanggal yang sudah tutup buku otomatis terkunci bagi Admin; hanya Super Admin yang diizinkan melakukan koreksi/void audit.

---

## Prinsip Integritas Data

- **Nominal Rupiah Integer**: Semua nilai uang disimpan sebagai `bigInteger` / `unsignedBigInteger` tanpa desimal/float.
- **Audit-Friendly Ledger**: Mutasi stok, arus kas, dan riwayat harga bersifat *append-only* — tidak pernah dihapus atau ditimpa diam-diam.
- **Atomik & Anti Race Condition**: Operasi penjualan, void, mutasi stok, arus kas, dan tutup buku menggunakan `DB::transaction()` + `lockForUpdate()` (dengan pengurutan ID barang ascending untuk mencegah *deadlock*).
- **Snapshot Harga & HPP**: Perubahan harga master di masa depan tidak merusak omzet, HPP, maupun laba histori nota sebelumnya.
- **Konsistensi Zona Waktu**: Seluruh batas hari tutup buku dan agregasi laporan menggunakan `Asia/Jakarta` (WIB) dengan query `whereBetween` yang portabel untuk SQLite maupun MySQL/PostgreSQL.

---

## Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Backend** | PHP 8.3+, Laravel 13, Laravel Fortify, Laravel Wayfinder |
| **Frontend** | Inertia.js v3, React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide Icons |
| **Database** | SQLite (lokal/testing) / MySQL / PostgreSQL |
| **Quality & Testing** | Pest 4, Larastan (PHPStan Level 7), Laravel Pint, Vite+ (`vp check`) |

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat

- PHP `>= 8.3` dengan ekstensi standar Laravel (`pdo_sqlite` / `pdo_mysql`, `mbstring`, `intl`, dll.)
- Composer
- Node.js `>= 22` & npm

### Langkah Setup

1. **Clone repository & masuk ke folder project:**
   ```bash
   git clone https://github.com/hagaitrg/pos-grosir.git
   cd pos-grosir
   ```

2. **Install dependency backend & frontend:**
   ```bash
   composer install
   npm install
   ```

3. **Salin file environment & generate application key:**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```

4. **Atur konfigurasi akun Super Admin awal di `.env` (opsional untuk `SuperAdminSeeder`):**
   ```env
   SU_EMAIL=owner@tokogrosir.local
   SU_PWD=PasswordKuat123!
   ```
   > Atau buat akun Super Admin kapan saja secara interaktif lewat command CLI di langkah 6.

5. **Jalankan migrasi & seeder dasar:**
   ```bash
   php artisan migrate
   php artisan db:seed
   ```
   Seeder dasar mengisi izin role default (`RolePermissionSeeder`), akun Super Admin dari env (`SuperAdminSeeder`), serta kategori/satuan/kategori kas awal (`MasterDataSeeder`).

6. **Membuat akun Super Admin manual (alternatif CLI):**
   ```bash
   php artisan pos:create-super-admin
   ```

7. **Build aset frontend & jalankan server pengembangan:**
   ```bash
   npm run build
   composer run dev
   ```
   Buka URL yang tampil di terminal (umumnya `http://127.0.0.1:8000`).

---

## Perintah Pengembangan, Testing & Audit

### Kualitas Kode & Pengujian

```bash
# Jalankan seluruh test Pest
php artisan test --compact

# Rapikan gaya kode PHP (Laravel Pint)
vendor/bin/pint --dirty --format agent

# Cek static analysis PHP (Larastan Level 7)
php vendor/bin/phpstan analyse --memory-limit=512M

# Cek TypeScript frontend
npm run types:check

# Cek format & lint frontend (Vite+)
npx vp check resources/js

# Build produksi frontend
npm run build
```

### Command Audit Operasional

```bash
# Cek ringkasan balance kas tunai, transfer bank, dan stok pada tanggal WIB tertentu
php artisan pos:check-balance --date=2026-12-23

# Audit kesesuaian saldo stok produk terhadap jumlah mutasi pada ledger stock_movements
php artisan pos:verify-stock-ledger
```

---

## Dokumentasi Pendukung

- **Buku Panduan Pengguna (PDF, Bahasa Indonesia untuk user awam):** [`docs/panduan-pengguna-pos-grosir.pdf`](docs/panduan-pengguna-pos-grosir.pdf)
- **Panduan Visual & Design System (*Warm Ledger Pastel*):** [`docs/design-guide.md`](docs/design-guide.md)
- **Cetak Biru & Checklist Fitur Inti:** [`docs/rencana-fitur-inti.md`](docs/rencana-fitur-inti.md)

---

## Lisensi

Project ini dilisensikan di bawah [MIT License](https://opensource.org/licenses/MIT).
