import Link from 'next/link';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Unit } from '@/core/domain/unit';
import type { BookId } from '@/core/domain/ids';

/**
 * Liste dense à lignes bordées plutôt que grille de cartes : sur 48 lois,
 * une carte par unité produit un mur illisible.
 */
export function UnitList({
  bookId,
  unitLabel,
  units,
}: {
  bookId: BookId;
  unitLabel: string;
  units: readonly Unit[];
}) {
  return (
    <ul className="divide-y divide-ink-800 border-y border-ink-800">
      {units.map((unit) => (
        <li key={unit.id}>
          <Link
            href={`/books/${bookId}/read/${unit.number}`}
            className="flex items-center gap-3 py-2.5 pr-1 transition-colors hover:bg-ink-850"
          >
            <span className="w-8 shrink-0 text-right font-serif text-sm text-paper-600 tabular-nums">
              {unit.number}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-paper-200">
              {unit.title ?? (
                <span className="text-paper-600">
                  {unitLabel} {unit.number}
                </span>
              )}
            </span>
            {unit.pageStart && (
              <span className="hidden shrink-0 text-xs text-paper-600 sm:inline tabular-nums">
                p. {unit.pageStart}
              </span>
            )}
            <StatusBadge status={unit.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
