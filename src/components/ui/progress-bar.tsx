import { cn } from '@/lib/utils/cn';

/**
 * Barre segmentée plutôt que continue : chaque segment est une unité.
 * Sur un livre de 48 lois, voir 12 traits pleins dit quelque chose de plus
 * concret qu'un « 25 % ».
 */
export function ProgressBar({
  done,
  total,
  className,
}: {
  done: number;
  total: number;
  className?: string;
}) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  if (total > 0 && total <= 60) {
    return (
      <div
        className={cn('flex gap-[2px]', className)}
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${done} sur ${total}`}
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1.5 flex-1 rounded-[1px]',
              i < done ? 'bg-patina-500' : 'bg-ink-700',
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-ink-700', className)}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="h-full rounded-full bg-patina-500" style={{ width: `${percent}%` }} />
    </div>
  );
}
