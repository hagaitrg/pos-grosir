<?php

namespace App\Enums;

enum TransactionStatus: string
{
    case Completed = 'completed';
    case Voided = 'voided';

    /**
     * Get the Bahasa Indonesia display label for this transaction status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Completed => 'Selesai',
            self::Voided => 'Dibatalkan',
        };
    }
}
