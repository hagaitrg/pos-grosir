<?php

namespace App\Enums;

enum CashFlowType: string
{
    case In = 'in';
    case Out = 'out';

    /**
     * Get the Bahasa Indonesia display label for this cash flow type.
     */
    public function label(): string
    {
        return match ($this) {
            self::In => 'Pemasukan',
            self::Out => 'Pengeluaran',
        };
    }
}
