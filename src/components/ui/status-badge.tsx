import { UNIT_STATUS_LABEL, type UnitStatus } from '@/core/domain/unit';
import { cn } from '@/lib/utils/cn';

const STYLES: Record<UnitStatus, string> = {
  a_lire: 'border-ink-600 text-paper-600',
  en_cours: 'border-brass-400/40 text-brass-400 bg-brass-950',
  termine: 'border-patina-600/40 text-patina-400 bg-patina-950',
};

export function StatusBadge({ status, className }: { status: UnitStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded border px-1.5 py-0.5',
        'text-[11px] font-medium tracking-wide',
        STYLES[status],
        className,
      )}
    >
      {UNIT_STATUS_LABEL[status]}
    </span>
  );
}
