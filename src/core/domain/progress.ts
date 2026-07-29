import type { BookProgress, BookWithProgress } from './book';

export const EMPTY_PROGRESS: BookProgress = {
  unitsTotal: 0,
  unitsDone: 0,
  unitsInProgress: 0,
  percent: 0,
  minutesLeft: 0,
  lastCompletedAt: null,
};

/** « 3 h 15 », « 45 min ». Zéro renvoie null : on n'affiche rien plutôt que « 0 min ». */
export function formatDuration(minutes: number): string | null {
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${String(rest).padStart(2, '0')}`;
}

export interface LibrarySummary {
  readonly booksTotal: number;
  readonly booksDone: number;
  readonly unitsDone: number;
  readonly unitsTotal: number;
  readonly minutesLeft: number;
}

export function summarize(books: readonly BookWithProgress[]): LibrarySummary {
  return books.reduce<LibrarySummary>(
    (acc, book) => ({
      booksTotal: acc.booksTotal + 1,
      booksDone: acc.booksDone + (book.status === 'termine' ? 1 : 0),
      unitsDone: acc.unitsDone + book.progress.unitsDone,
      unitsTotal: acc.unitsTotal + book.progress.unitsTotal,
      minutesLeft:
        acc.minutesLeft + (book.status === 'abandonne' ? 0 : book.progress.minutesLeft),
    }),
    { booksTotal: 0, booksDone: 0, unitsDone: 0, unitsTotal: 0, minutesLeft: 0 },
  );
}

/**
 * L'unité à reprendre : la première en cours, sinon la première à lire.
 * C'est ce que le tableau de bord met en avant, pour que l'utilisateur n'ait
 * pas à chercher où il en était.
 */
export function nextUnitNumber(
  units: readonly { number: number; status: string }[],
): number | null {
  const inProgress = units.find((u) => u.status === 'en_cours');
  if (inProgress) return inProgress.number;
  const todo = units.find((u) => u.status === 'a_lire');
  return todo?.number ?? null;
}
