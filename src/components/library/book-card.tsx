import Link from 'next/link';
import { ProgressBar } from '@/components/ui/progress-bar';
import { formatDuration } from '@/core/domain/progress';
import { formatRelative, pluralize } from '@/lib/utils/format';
import type { BookWithProgress } from '@/core/domain/book';

export function BookCard({
  book,
  resumeAt,
}: {
  book: BookWithProgress;
  resumeAt: number | null;
}) {
  const { progress } = book;
  const remaining = formatDuration(progress.minutesLeft);
  const lastSession = formatRelative(progress.lastCompletedAt);

  return (
    <Link
      href={`/books/${book.id}`}
      className="group block rounded-card border border-ink-800 bg-ink-850 p-4
                 transition-colors hover:border-ink-600"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-serif text-lg leading-snug text-paper-50">
            {book.title}
          </h2>
          {book.author && (
            <p className="mt-0.5 truncate text-[13px] text-paper-400">{book.author}</p>
          )}
        </div>
        <span className="shrink-0 font-serif text-lg text-paper-400 tabular-nums">
          {progress.percent}%
        </span>
      </div>

      <ProgressBar done={progress.unitsDone} total={progress.unitsTotal} className="mt-3" />

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-paper-600">
        <span>
          {progress.unitsDone} / {progress.unitsTotal} {pluralize(progress.unitsTotal, book.unitLabel)}
        </span>
        {remaining && <span>· {remaining} restantes</span>}
        {lastSession && <span>· {lastSession}</span>}
      </div>

      {resumeAt !== null && (
        <p className="mt-3 text-[13px] text-patina-400 transition-colors group-hover:text-patina-500">
          Reprendre : {book.unitLabel} {resumeAt} →
        </p>
      )}
    </Link>
  );
}
