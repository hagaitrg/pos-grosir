<?php

namespace App\Console\Commands;

use App\Services\DailyReconciliationService;
use Illuminate\Console\Command;

class VerifyStockLedgerCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pos:verify-stock-ledger';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Mengaudit kesesuaian saldo stok produk terhadap jumlah mutasi pada ledger stock_movements';

    /**
     * Execute the console command.
     */
    public function handle(DailyReconciliationService $service): int
    {
        $audit = $service->auditStockLedger();

        if ($audit['mismatch_count'] === 0) {
            $this->info("Audit selesai: seluruh {$audit['total_products']} barang sinkron dengan ledger mutasi stok.");

            return self::SUCCESS;
        }

        $this->error("Ditemukan {$audit['mismatch_count']} dari {$audit['total_products']} barang tidak sinkron dengan ledger mutasi stok:");

        $rows = array_map(
            fn (array $item): array => [
                $item['product_id'],
                $item['sku'],
                $item['name'],
                $item['product_stock'],
                $item['ledger_sum'],
                $item['difference'],
            ],
            $audit['mismatches'],
        );

        $this->table(
            ['ID', 'SKU', 'Barang', 'Stok Produk', 'Sum Ledger', 'Selisih'],
            $rows,
        );

        return self::FAILURE;
    }
}
