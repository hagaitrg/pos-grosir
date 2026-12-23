<?php

namespace App\Console\Commands;

use App\Services\DailyReconciliationService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class CheckBalanceCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pos:check-balance {--date= : Tanggal bisnis WIB (YYYY-MM-DD, default hari ini)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Memeriksa balance kas tunai, transfer bank, dan stok barang pada tanggal bisnis WIB tertentu';

    /**
     * Execute the console command.
     */
    public function handle(DailyReconciliationService $service): int
    {
        $rawDate = $this->option('date');
        $date = is_string($rawDate) && trim($rawDate) !== ''
            ? trim($rawDate)
            : CarbonImmutable::now(DailyReconciliationService::BUSINESS_TIMEZONE)->format('Y-m-d');

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1) {
            $this->error("Format tanggal [{$date}] tidak valid. Gunakan format YYYY-MM-DD.");

            return self::FAILURE;
        }

        $parsedDate = CarbonImmutable::createFromFormat('Y-m-d', $date, DailyReconciliationService::BUSINESS_TIMEZONE);

        if (! $parsedDate instanceof CarbonImmutable || $parsedDate->format('Y-m-d') !== $date) {
            $this->error("Tanggal [{$date}] tidak valid.");

            return self::FAILURE;
        }

        $preview = $service->previewForDate($date);
        $stockRows = $service->stockBalanceForDate($date);

        $this->info("Ringkasan Balance Akhir Hari — {$date} (WIB)");
        $this->line('Status Tutup Buku: '.($preview['is_closed'] ? 'SUDAH DITUTUP' : 'BELUM DITUTUP'));
        $this->newLine();

        $cashTable = [
            ['Kas Awal Laci', $this->formatRupiah($preview['opening_cash'])],
            ['Kas Masuk Tunai', $this->formatRupiah($preview['expected_cash_in'])],
            ['Kas Keluar Tunai', $this->formatRupiah($preview['expected_cash_out'])],
            ['Kas Seharusnya (Laci)', $this->formatRupiah($preview['expected_closing_cash'])],
        ];

        if ($preview['reconciliation'] !== null) {
            $reconciliation = $preview['reconciliation'];
            $cashTable[] = ['Kas Fisik Aktual', $this->formatRupiah($reconciliation->actual_closing_cash)];
            $cashTable[] = ['Selisih', $this->formatRupiah($reconciliation->cash_difference)];
            $cashTable[] = ['Status Rekonsiliasi', $reconciliation->status->label()];
        }

        $this->table(['Komponen Kas Tunai', 'Nominal'], $cashTable);

        $this->table(
            ['Komponen Transfer Bank', 'Nominal'],
            [
                ['Uang Masuk Bank', $this->formatRupiah($preview['bank_in'])],
                ['Uang Keluar Bank', $this->formatRupiah($preview['bank_out'])],
                ['Mutasi Bersih Bank', $this->formatRupiah($preview['bank_net'])],
            ],
        );

        $mismatchCount = 0;
        $stockTable = [];

        foreach ($stockRows as $row) {
            if (! $row['is_synced']) {
                $mismatchCount++;
            }

            $stockTable[] = [
                $row['sku'],
                $row['name'],
                $row['opening_stock'],
                $row['stock_in'],
                $row['stock_out'],
                $row['stock_adjustment'],
                $row['void_reversal'],
                $row['expected_closing_stock'],
                $row['current_stock'],
                $row['is_synced'] ? 'SINKRON' : 'SELISIH',
            ];
        }

        if ($stockTable !== []) {
            $this->table(
                ['SKU', 'Barang', 'Awal', 'Masuk', 'Keluar', 'Adj', 'Void', 'Akhir', 'Aktual', 'Status'],
                $stockTable,
            );
        } else {
            $this->line('Tidak ada barang aktif atau mutasi stok pada tanggal ini.');
        }

        if ($mismatchCount > 0) {
            $this->error("Terdeteksi {$mismatchCount} barang dengan selisih antara stok produk dan ledger mutasi!");

            return self::FAILURE;
        }

        $this->info('Pemeriksaan balance selesai. Semua ledger stok sinkron.');

        return self::SUCCESS;
    }

    /**
     * Format an integer Rupiah value for terminal output.
     */
    private function formatRupiah(int $amount): string
    {
        $prefix = $amount < 0 ? '-Rp ' : 'Rp ';

        return $prefix.number_format(abs($amount), 0, ',', '.');
    }
}
