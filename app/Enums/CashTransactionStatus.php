<?php

namespace App\Enums;

enum CashTransactionStatus: string
{
    case Posted = 'posted';
    case Voided = 'voided';

    /**
     * Get the Bahasa Indonesia display label for this cash transaction status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Posted => 'Tercatat',
            self::Voided => 'Dibatalkan',
        };
    }
}
