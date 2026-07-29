import type { BookId, TemplateId } from './ids';

export const BOOK_STATUSES = ['a_lire', 'en_cours', 'termine', 'abandonne'] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];

export const BOOK_STATUS_LABEL: Record<BookStatus, string> = {
  a_lire: 'à lire',
  en_cours: 'en cours',
  termine: 'terminé',
  abandonne: 'abandonné',
};

export interface Book {
  readonly id: BookId;
  readonly templateId: TemplateId | null;
  readonly title: string;
  readonly author: string | null;
  readonly unitLabel: string;
  readonly totalUnits: number;
  readonly minutesPerUnit: number;
  readonly pdfPath: string | null;
  readonly pdfPageCount: number | null;
  readonly pdfPageOffset: number;
  readonly lastPageRead: number | null;
  readonly status: BookStatus;
  readonly position: number;
}

export interface BookProgress {
  readonly unitsTotal: number;
  readonly unitsDone: number;
  readonly unitsInProgress: number;
  readonly percent: number;
  readonly minutesLeft: number;
  readonly lastCompletedAt: string | null;
}

export type BookWithProgress = Book & { readonly progress: BookProgress };

export const hasPdf = (book: Book): boolean => book.pdfPath !== null;

/**
 * Le PDF et le livre imprimé ne partagent pas la même numérotation :
 * les pages liminaires décalent tout. L'offset est saisi une fois par livre.
 */
export function toPdfPage(book: Book, printedPage: number): number {
  return Math.max(1, printedPage + book.pdfPageOffset);
}

export function toPrintedPage(book: Book, pdfPage: number): number {
  return pdfPage - book.pdfPageOffset;
}

/** Page d'ouverture : reprise là où on s'est arrêté, sinon début de l'unité. */
export function openingPage(book: Book, unitPageStart: number | null): number {
  if (book.lastPageRead) return book.lastPageRead;
  if (unitPageStart) return toPdfPage(book, unitPageStart);
  return 1;
}
