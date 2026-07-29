import { formatDate } from '@/lib/utils/format';
import type { SummaryLine } from '@/core/domain/review';

/**
 * L'écran signature de l'application : le livre réduit à ce que le lecteur en
 * a formulé. Numérotation en chiffres, texte en serif, aucune décoration :
 * ce qui doit rester en mémoire, ce sont les phrases.
 */
export function ReviewList({
  lines,
  unitLabel,
}: {
  lines: readonly SummaryLine[];
  unitLabel: string;
}) {
  return (
    <ol className="flex flex-col">
      {lines.map((line, index) => (
        <li
          key={`${line.unitNumber}-${index}`}
          className="grid grid-cols-[2.5rem_1fr] gap-4 border-t border-ink-800 py-5 first:border-t-0"
        >
          <span className="pt-0.5 text-right font-serif text-lg text-paper-600 tabular-nums">
            {line.unitNumber}
          </span>

          <div className="min-w-0">
            <p className="font-serif text-[17px] leading-relaxed text-paper-50">
              {line.content}
            </p>
            <p className="mt-2 text-[11px] text-paper-600">
              {line.unitTitle ?? `${unitLabel} ${line.unitNumber}`}
              {line.completedAt && <> · terminé le {formatDate(line.completedAt)}</>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
