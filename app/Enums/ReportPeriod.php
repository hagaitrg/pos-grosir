<?php

namespace App\Enums;

enum ReportPeriod: string
{
    case Daily = 'daily';
    case Weekly = 'weekly';
    case Monthly = 'monthly';
    case Yearly = 'yearly';
    case Custom = 'custom';

    /**
     * Get the Bahasa Indonesia display label for this reporting period.
     */
    public function label(): string
    {
        return match ($this) {
            self::Daily => 'Harian',
            self::Weekly => 'Mingguan',
            self::Monthly => 'Bulanan',
            self::Yearly => 'Tahunan',
            self::Custom => 'Rentang Tanggal',
        };
    }
}
