import 'server-only';
import * as booksRepo from '@/data/repositories/books.repo';
import * as unitsRepo from '@/data/repositories/units.repo';
import { createClient } from '@/data/supabase/server';
import { nextUnitNumber, summarize } from '@/core/domain/progress';
import { currentUser } from './session';
import type { BookWithProgress } from '@/core/domain/book';
import type { LibrarySummary } from '@/core/domain/progress';

export interface LibraryEntry {
  readonly book: BookWithProgress;
  /** Unité à reprendre : la première en cours, sinon la première à lire. */
  readonly resumeAt: number | null;
}

export interface LibraryView {
  readonly entries: readonly LibraryEntry[];
  readonly summary: LibrarySummary;
}

export async function getLibrary(): Promise<LibraryView> {
  const books = await booksRepo.listWithProgress();

  const entries = await Promise.all(
    books.map(async (book) => ({
      book,
      resumeAt: nextUnitNumber(await unitsRepo.listByBook(book.id)),
    })),
  );

  return { entries, summary: summarize(books) };
}

/**
 * Crée les modèles et les livres de départ au premier login.
 * L'idempotence est garantie côté SQL, l'appel est donc sûr à répéter.
 */
export async function ensureLibraryBootstrapped(): Promise<void> {
  const userId = await currentUser();
  const db = await createClient();
  const { error } = await db.rpc('bootstrap_library', { p_user_id: userId });
  if (error) console.error('[bootstrap] échec', error);
}
