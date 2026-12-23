<?php

namespace App\Enums;

enum StockMovementType: string
{
    case In = 'in';
    case Out = 'out';
    case Adjustment = 'adjustment';
    case VoidReversal = 'void_reversal';

    /**
     * Get the Bahasa Indonesia display label for this stock movement type.
     */
    public function label(): string
    {
        return match ($this) {
            self::In => 'Barang Masuk',
            self::Out => 'Barang Keluar',
            self::Adjustment => 'Penyesuaian Stok',
            self::VoidReversal => 'Pembatalan (Void)',
        };
    }

    /**
     * Get the movement types allowed for manual stock recording.
     *
     * @return list<self>
     */
    public static function manualTypes(): array
    {
        return [
            self::In,
            self::Out,
            self::Adjustment,
        ];
    }
}
