<?php

namespace App\Enums;

enum ReconciliationStatus: string
{
    case Balanced = 'balanced';
    case Over = 'over';
    case Short = 'short';

    /**
     * Get the Bahasa Indonesia display label for this reconciliation status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Balanced => 'Balance',
            self::Over => 'Lebih',
            self::Short => 'Kurang',
        };
    }

    /**
     * Resolve the reconciliation status from actual minus expected cash difference.
     */
    public static function fromDifference(int $difference): self
    {
        return match (true) {
            $difference > 0 => self::Over,
            $difference < 0 => self::Short,
            default => self::Balanced,
        };
    }
}
