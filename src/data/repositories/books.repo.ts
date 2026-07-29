import 'server-only';
import { createClient } from '../supabase/server';
import { toBook, toBookWithProgress, toProgress } from '../mappers';
import { unwrap, unwrapList } from './errors';
import { EMPTY_PROGRESS } from '@/core/domain/progress';
import type { BookId, TemplateId, UserId } from '@/core/domain/ids';
import type { Book, BookWithProgress } from '@/core/domain/book';

// Littéral (et non concaténation) : le parseur de requêtes de supabase-js
// dérive le type de retour de cette chaîne, il lui faut un type littéral.
const BOOK_COLUMNS =
  'id, user_id, template_id, title, author, unit_label, total_units, minutes_per_unit, pdf_path, pdf_page_count, pdf_page_offset, last_page_read, status, position, created_at, updated_at' as const;

export async function listWithProgress(): Promise<BookWithProgress[]> {
  const db = await createClient();

  // Deux requêtes plutôt qu'une jointure imbriquée : la vue book_progress
  // agrège déjà, l'imbriquer dans un select PostgREST coûterait un tri par livre.
  const [books, progress] = await Promise.all([
    db.from('books').select(BOOK_COLUMNS).order('position').order('created_at'),
    db.from('book_progress').select('*'),
  ]);

  const rows = unwrapList(books, 'bibliothèque');
  const byBook = new Map(
    unwrapList(progress, 'progression').map((p) => [p.book_id, toProgress(p)]),
  );

  return rows.map((row) => toBookWithProgress(row, byBook.get(row.id) ?? EMPTY_PROGRESS));
}

export async function findById(id: BookId): Promise<BookWithProgress> {
  const db = await createClient();

  const [book, progress] = await Promise.all([
    db.from('books').select(BOOK_COLUMNS).eq('id', id).single(),
    db.from('book_progress').select('*').eq('book_id', id).maybeSingle(),
  ]);

  const row = unwrap(book, 'livre');
  return toBookWithProgress(row, progress.data ? toProgress(progress.data) : EMPTY_PROGRESS);
}

export interface CreateBookInput {
  userId: UserId;
  templateId: TemplateId | null;
  title: string;
  author: string | null;
  unitLabel: string;
  totalUnits: number;
  minutesPerUnit: number;
}

export async function create(input: CreateBookInput): Promise<Book> {
  const db = await createClient();
  const nextPosition = await countBooks();

  const result = await db
    .from('books')
    .insert({
      user_id: input.userId,
      template_id: input.templateId,
      title: input.title,
      author: input.author,
      unit_label: input.unitLabel,
      total_units: input.totalUnits,
      minutes_per_unit: input.minutesPerUnit,
      position: nextPosition,
    })
    .select(BOOK_COLUMNS)
    .single();

  return toBook(unwrap(result, 'livre'));
}

async function countBooks(): Promise<number> {
  const db = await createClient();
  const { count } = await db.from('books').select('id', { count: 'exact', head: true });
  return count ?? 0;
}

export async function update(
  id: BookId,
  patch: Partial<{
    title: string; author: string | null; unitLabel: string; totalUnits: number;
    minutesPerUnit: number; templateId: TemplateId | null;
    pdfPath: string | null; pdfPageCount: number | null; pdfPageOffset: number;
    status: Book['status'];
  }>,
): Promise<void> {
  const db = await createClient();
  const result = await db
    .from('books')
    .update({
      ...(patch.title !== undefined && { title: patch.title }),
      ...(patch.author !== undefined && { author: patch.author }),
      ...(patch.unitLabel !== undefined && { unit_label: patch.unitLabel }),
      ...(patch.totalUnits !== undefined && { total_units: patch.totalUnits }),
      ...(patch.minutesPerUnit !== undefined && { minutes_per_unit: patch.minutesPerUnit }),
      ...(patch.templateId !== undefined && { template_id: patch.templateId }),
      ...(patch.pdfPath !== undefined && { pdf_path: patch.pdfPath }),
      ...(patch.pdfPageCount !== undefined && { pdf_page_count: patch.pdfPageCount }),
      ...(patch.pdfPageOffset !== undefined && { pdf_page_offset: patch.pdfPageOffset }),
      ...(patch.status !== undefined && { status: patch.status }),
    })
    .eq('id', id);

  if (result.error) unwrap(result as never, 'livre');
}

/**
 * Position de lecture. Écriture très fréquente (à chaque page tournée),
 * volontairement isolée : pas de select de retour, pas de revalidation.
 */
export async function saveReadingPosition(id: BookId, pdfPage: number): Promise<void> {
  const db = await createClient();
  await db.from('books').update({ last_page_read: pdfPage }).eq('id', id);
}

export async function remove(id: BookId): Promise<void> {
  const db = await createClient();
  const result = await db.from('books').delete().eq('id', id);
  if (result.error) unwrap(result as never, 'livre');
}
