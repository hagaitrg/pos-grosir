# Design Guide — POS Grosir ("Warm Ledger Pastel")

Dokumen ini adalah panduan visual resmi antarmuka **POS Grosir**. Seluruh halaman baru maupun perubahan UI pada Langkah 3–7 wajib mengikuti panduan ini agar aplikasi tetap nyaman dipakai berjam-jam di toko, rapi, konsisten, dan **bebas dari "AI Slop"**.

---

## 1. Filosofi Desain & Aturan Anti-AI-Slop

Tema **Warm Ledger Pastel** terinspirasi dari buku kas kertas hangat (*warm ledger*) yang dipadukan dengan penanda warna pastel lembut (*sage-mint, rose, amber, sky, lavender*). Tujuannya bukan pamer efek visual, melainkan membuat operator toko **cepat memindai status stok, arus kas, dan selisih balance** tanpa mata cepat lelah.

### WAJIB
- **Tenang & ramah mata**: Gunakan latar kertas hangat (`bg-background`), kartu putih bersih (`bg-card`), dan sidebar linen lembut (`bg-sidebar`). Hindari kontras ekstrem hitam pekat `#000` di atas putih menyilaukan `#fff`.
- **Warna hanya membawa makna (semantik)**: Jangan memberi warna pastel acak untuk dekorasi. Setiap warna punya arti domain yang tetap (lihat Bagian 2).
- **Kepadatan informasi pas untuk POS**: Operator grosir butuh cepat mencari data — utamakan tabel bersih, toolbar pencarian instan, dan angka yang sejajar (`tabular-nums`).
- **Paritas Light & Dark Mode**: Semua warna wajib menggunakan token CSS semantik (`bg-card`, `text-muted-foreground`, `bg-pastel-mint`, dll.), bukan hex/warna Tailwind mentah seperti `bg-green-100` atau `text-gray-500`.
- **Bahasa Indonesia natural**: Label tombol, header tabel, placeholder, empty state, dan pesan konfirmasi memakai Bahasa Indonesia operasional toko.

### DILARANG KERAS (Anti-AI-Slop)
- Gradient neon, ungu-ke-pink, rainbow, atau tombol gradient.
- Glassmorphism berlebihan (`backdrop-blur`), orb/blob blur di latar belakang, atau *glowing shadow*.
- Emoji dekoratif di judul halaman, kartu statistik, tombol, atau badge. Gunakan ikon `lucide-react` yang konsisten dan seukuran.
- Banner hero besar / ilustrasi kosong yang menghabiskan layar atas pada halaman kerja harian.
- Kartu statistik warna-warni *full block* (seluruh kartu dicat biru/hijau/kuning pekat). Gunakan `StatCard` putih bersih dengan titik indikator & border pastel tipis.
- Tumpukan shadow tebal atau animasi berlebih yang memperlambat kerja kasir.

---

## 2. Sistem Warna ("Warm Ledger Pastel")

Seluruh token didefinisikan di `resources/css/app.css` menggunakan format `oklch`.

### 2.1 Token Surface & Netral

| Token | Peran | Nuansa Light Mode | Nuansa Dark Mode |
| :--- | :--- | :--- | :--- |
| `--background` | Kanvas utama halaman | Warm off-white (`0.985 0.008 85`) | Warm deep slate (`0.18 0.01 165`) |
| `--card` | Permukaan kartu, tabel, dialog | Crisp white (`1 0 0`) | Elevated slate (`0.215 0.011 165`) |
| `--sidebar` | Latar navigasi samping | Warm linen (`0.955 0.012 80`) | Deep forest-slate (`0.155 0.01 165`) |
| `--primary` | Tombol utama & aksen aktif | Sage-teal tenang (`0.49 0.075 168`) | Soft sage-teal (`0.72 0.08 168`) |
| `--muted-foreground` | Teks sekunder / caption | Neutral slate-sage (`0.50 0.014 155`) | Soft mist (`0.71 0.014 155`) |
| `--border` | Garis pemisah & border kartu | Soft sand (`0.91 0.012 80`) | Muted slate (`0.30 0.012 165`) |
| `--destructive` | Aksi destruktif (hapus/void) | Soft brick rose (`0.56 0.16 20`) | Muted brick rose (`0.55 0.14 20`) |

### 2.2 Lima Token Pastel Semantik (Mapping Domain POS Grosir)

Setiap warna tersedia dalam 3 token: `bg-pastel-<nama>`, `text-pastel-<nama>-foreground`, dan `border-pastel-<nama>-border`, serta langsung tersedia sebagai varian komponen `<Badge variant="...">`.

| Varian | Makna Domain POS Grosir | Contoh Penggunaan |
| :--- | :--- | :--- |
| **`mint`** | Positif, masuk, selesai, sehat | Pemasukan kas, Penjualan, Laba positif, Status `Aktif`, Status rekonsiliasi `Balance`, Kategori Barang |
| **`rose`** | Keluar, negatif, nonaktif, batal | Pengeluaran kas, Status `Nonaktif`, Transaksi `Voided`, Status rekonsiliasi `Kurang`, Hover tombol hapus |
| **`amber`** | Perhatian, fleksibel, non-laba | Kategori `Non-Laba` (Kulakan Stok), Konversi satuan `Sesuai per barang`, Stok menipis, Status `Lebih`, Tag `Akun Anda` |
| **`sky`** | Informasi teknis, kode, transfer | Kode satuan (`PCS`, `HALF_DOZEN`, `DUS`), Pembayaran `Transfer Bank`, Role `Admin`, Supplier, Jumlah aktif |
| **`lavender`** | Sistem, hak akses, terkunci | Role `Super Admin`, Badge `Sistem` terkunci, Halaman Hak Akses & Manajemen User |

---

## 3. Tipografi & Penulisan Angka

- **Font utama**: `Instrument Sans` (konfigurasi di `vite.config.ts` & `resources/css/app.css`).
- **Angka wajib `tabular-nums`**: Setiap nominal Rupiah, kuantitas stok, faktor konversi, nomor telepon, counter statistik, dan selisih balance **wajib** memakai class `tabular-nums` agar kolom rata vertikal dan mudah dibandingkan.
- **Hirarki ukuran**:
  - Judul halaman (`PageHeader`): `text-xl font-semibold tracking-tight`
  - Deskripsi halaman: `text-sm text-muted-foreground`
  - Angka `StatCard`: `text-2xl font-semibold tracking-tight tabular-nums`
  - Header kolom tabel: `text-xs font-medium tracking-wide text-muted-foreground uppercase`
  - Isi tabel & form: `text-sm`
  - Kode teknis (slug, SKU, kode satuan): `font-mono text-xs`

---

## 4. Pola Komponen Standar

### 4.1 `PageHeader` (`resources/js/components/page-header.tsx`)
Digunakan di bagian paling atas setiap halaman modul:
- Ikon `lucide-react` di dalam kotak pastel lembut (`size-10 rounded-xl border`) sesuai `tone` modul.
- Judul + deskripsi singkat (maks. 1–2 baris).
- Satu tombol aksi utama (`action`) di sisi kanan bila user memiliki permission.

### 4.2 `StatCard` (`resources/js/components/stat-card.tsx`)
- Maksimal **3–4 kartu ringkas** per baris (`grid gap-4 sm:grid-cols-3` atau `lg:grid-cols-4`).
- Tetap memakai permukaan `bg-card`, border pastel tipis, dan titik warna semantik kecil (`size-2 rounded-full`).

### 4.3 Toolbar Pencarian & Filter
Letakkan di bar atas dalam kartu tabel (`border-b border-border/70 px-5 py-3.5`):
- Input pencarian dengan ikon `Search` di kiri (`pl-9`).
- Filter segmented tab di kanan (`bg-muted/50 border border-border/70 p-1 rounded-lg`, item aktif `bg-card shadow-xs`).
- Atau counter ringkas `X data ditampilkan` dengan `tabular-nums`.

### 4.4 Tabel Data
- Dibungkus `<Card className="gap-0 border-border/80 py-0 shadow-xs">` dan `<div className="overflow-x-auto">`.
- Header: `bg-muted/35 border-b border-border/70`, padding `px-5 py-3`.
- Baris: `divide-y divide-border/60`, padding `px-5 py-3.5`, hover `hover:bg-muted/30`.
- Tombol hapus/nonaktif memakai `variant="outline"` default dengan hover lembut rose (`hover:border-pastel-rose-border hover:bg-pastel-rose hover:text-pastel-rose-foreground`) agar tidak terlihat agresif saat diam.
- Empty state jelas membedakan "belum ada data" vs "tidak cocok dengan pencarian/filter".

### 4.5 Dialog Form & Konfirmasi
- Gunakan komponen `Dialog` bawaan (`sm:max-w-lg` untuk form, `sm:max-w-md` untuk konfirmasi hapus/void).
- Field dibungkus `flex flex-col gap-2`, error memakai `<InputError />`.
- Untuk form yang tidak mengubah data sistem (mis. `is_system`), tampilkan teks bantuan singkat dan disable input terkait.

### 4.6 Sidebar (`resources/js/components/app-sidebar.tsx`)
- Menggunakan `AppLogo` dengan ikon `Store` dan subtitle `Stok & Keuangan`.
- Menu dikelompokkan dengan `NavMain` sesuai domain (`Utama`, `Operasional`, `Master Data`, `Administrasi`) dan disaring berdasarkan `auth.permissions`.
- Jangan menaruh link bawaan starter kit (`Repository`, `Documentation`).

---

## 5. Checklist Review UI Sebelum Merge

Sebelum menyelesaikan setiap halaman baru (Langkah 3–7):
- [ ] Tidak ada gradient dekoratif, glassmorphism, emoji dekoratif, atau hero berlebihan.
- [ ] Semua warna status memakai token/varian pastel semantik (`mint`, `rose`, `amber`, `sky`, `lavender`) — bukan warna mentah Tailwind.
- [ ] Teruji enak dilihat di **Light Mode** dan **Dark Mode**.
- [ ] Seluruh nominal uang, stok, konversi, dan counter memakai `tabular-nums`.
- [ ] Halaman memakai `PageHeader`, `StatCard` (bila relevan), dan tabel dengan padding `px-5 py-3.5`.
- [ ] Lolos `npm run types:check`, `npx vp check resources/js`, dan `npm run build`.
