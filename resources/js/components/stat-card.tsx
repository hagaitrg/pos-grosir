import { cn } from '@/lib/utils';

export type StatTone =
    | 'neutral'
    | 'mint'
    | 'rose'
    | 'amber'
    | 'sky'
    | 'lavender';

const DOT_CLASSES: Record<StatTone, string> = {
    neutral: 'bg-muted-foreground/50',
    mint: 'bg-pastel-mint-foreground',
    rose: 'bg-pastel-rose-foreground',
    amber: 'bg-pastel-amber-foreground',
    sky: 'bg-pastel-sky-foreground',
    lavender: 'bg-pastel-lavender-foreground',
};

const TINT_CLASSES: Record<StatTone, string> = {
    neutral: 'border-border bg-card',
    mint: 'border-pastel-mint-border/80 bg-card',
    rose: 'border-pastel-rose-border/80 bg-card',
    amber: 'border-pastel-amber-border/80 bg-card',
    sky: 'border-pastel-sky-border/80 bg-card',
    lavender: 'border-pastel-lavender-border/80 bg-card',
};

type Props = {
    label: string;
    value: string | number;
    hint?: string;
    tone?: StatTone;
};

export function StatCard({ label, value, hint, tone = 'neutral' }: Props) {
    return (
        <div
            className={cn(
                'flex flex-col gap-1.5 rounded-xl border px-4 py-3.5 shadow-xs',
                TINT_CLASSES[tone],
            )}
        >
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <span
                    className={cn(
                        'size-2 shrink-0 rounded-full',
                        DOT_CLASSES[tone],
                    )}
                />
                <span>{label}</span>
            </div>
            <div className="flex flex-col gap-0.5">
                <span className="truncate text-2xl font-semibold tracking-tight whitespace-nowrap text-foreground tabular-nums">
                    {value}
                </span>
                {hint && (
                    <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {hint}
                    </span>
                )}
            </div>
        </div>
    );
}
