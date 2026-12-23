import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type PastelTone = 'mint' | 'sky' | 'amber' | 'lavender' | 'rose';

const TONE_CLASSES: Record<PastelTone, string> = {
    mint: 'border-pastel-mint-border bg-pastel-mint text-pastel-mint-foreground',
    sky: 'border-pastel-sky-border bg-pastel-sky text-pastel-sky-foreground',
    amber: 'border-pastel-amber-border bg-pastel-amber text-pastel-amber-foreground',
    lavender:
        'border-pastel-lavender-border bg-pastel-lavender text-pastel-lavender-foreground',
    rose: 'border-pastel-rose-border bg-pastel-rose text-pastel-rose-foreground',
};

type Props = {
    title: string;
    description?: string;
    icon?: LucideIcon;
    tone?: PastelTone;
    action?: ReactNode;
};

export function PageHeader({
    title,
    description,
    icon: Icon,
    tone = 'mint',
    action,
}: Props) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
                {Icon && (
                    <div
                        className={cn(
                            'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border',
                            TONE_CLASSES[tone],
                        )}
                    >
                        <Icon className="size-5" />
                    </div>
                )}
                <div className="flex flex-col gap-1">
                    <h1 className="text-xl font-semibold tracking-tight text-foreground">
                        {title}
                    </h1>
                    {description && (
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
            </div>

            {action && <div className="shrink-0">{action}</div>}
        </header>
    );
}
