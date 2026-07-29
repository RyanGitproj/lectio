import 'server-only';
import * as booksRepo from '@/data/repositories/books.repo';
import * as reviewRepo from '@/data/repositories/review.repo';
import type { BookId } from '@/core/domain/ids';
import type { BookWithProgress } from '@/core/domain/book';
import type { SummaryLine } from '@/core/domain/review';

export interface ReviewView {
  readonly book: BookWithProgress;
  readonly lines: readonly SummaryLine[];
}

/**
 * Le condensé d'un livre : uniquement les champs de synthèse des unités
 * terminées. C'est le seul écran qui produit quelque chose que l'utilisateur
 * n'a pas écrit d'une traite, et pourtant tout y est de sa main.
 */
export async function getReview(bookId: BookId): Promise<ReviewView> {
  const [book, lines] = await Promise.all([
    booksRepo.findById(bookId),
    reviewRepo.listSummaries(bookId),
  ]);
  return { book, lines };
}
