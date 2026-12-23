const numberFormatter = new Intl.NumberFormat('id-ID');

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
});

/**
 * Format an integer Rupiah amount into Indonesian currency display format.
 */
export function formatRupiah(amount: number): string {
    const absFormatted = numberFormatter.format(Math.abs(amount));

    return amount < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

/**
 * Format an integer count with Indonesian thousands separators.
 */
export function formatNumber(value: number): string {
    return numberFormatter.format(value);
}

/**
 * Format an ISO timestamp string into WIB (Asia/Jakarta) display format.
 */
export function formatDateTimeWib(iso: string | null): string {
    if (!iso) {
        return '-';
    }

    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) {
        return '-';
    }

    return `${dateTimeFormatter.format(date)} WIB`;
}

/**
 * Format a base-unit stock figure into the largest matching wholesale unit breakdown.
 */
export function formatStockBreakdown(
    stock: number,
    baseUnitName: string,
    productUnits: {
        conversion_factor: number;
        is_base: boolean;
        is_active: boolean;
        unit?: { name: string } | null;
    }[],
): string | null {
    if (stock <= 0) {
        return null;
    }

    const largestUnit = [...productUnits]
        .filter(
            (pu) =>
                !pu.is_base &&
                pu.is_active &&
                pu.conversion_factor > 1 &&
                stock >= pu.conversion_factor &&
                Boolean(pu.unit?.name),
        )
        .sort((a, b) => b.conversion_factor - a.conversion_factor)[0];

    if (!largestUnit || !largestUnit.unit) {
        return null;
    }

    const wholeCount = Math.floor(stock / largestUnit.conversion_factor);
    const remainder = stock % largestUnit.conversion_factor;

    if (remainder === 0) {
        return `${formatNumber(wholeCount)} ${largestUnit.unit.name}`;
    }

    return `${formatNumber(wholeCount)} ${largestUnit.unit.name} + ${formatNumber(remainder)} ${baseUnitName}`;
}
