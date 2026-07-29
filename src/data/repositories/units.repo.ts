import 'server-only';
import { createClient } from '../supabase/server';
import { toUnit } from '../mappers';
import { unwrap, unwrapList } from './errors';
import type { BookId, UnitId } from '@/core/domain/ids';
import type { Unit, UnitStatus } from '@/core/domain/unit';

const UNIT_COLUMNS =
  'id, book_id, number, title, status, page_start, page_end, completed_at, created_at, updated_at' as const;

export async function listByBook(bookId: BookId): Promise<Unit[]> {
  const db = await createClient();
  const result = await db
    .from('units').select(UNIT_COLUMNS).eq('book_id', bookId).order('number');
  return unwrapList(result, 'unités').map(toUnit);
}

export async function findByNumber(bookId: BookId, number: number): Promise<Unit> {
  const db = await createClient();
  const result = await db
    .from('units').select(UNIT_COLUMNS)
    .eq('book_id', bookId).eq('number', number).single();
  return toUnit(unwrap(result, 'unité'));
}

export async function setStatus(id: UnitId, status: UnitStatus): Promise<void> {
  const db = await createClient();
  // completed_at est géré par un trigger : ne jamais l'écrire depuis le client.
  const result = await db.from('units').update({ status }).eq('id', id);
  if (result.error) unwrap(result as never, 'unité');
}

export async function updateDetails(
  id: UnitId,
  patch: { title?: string | null; pageStart?: number | null; pageEnd?: number | null },
): Promise<void> {
  const db = await createClient();
  const result = await db
    .from('units')
    .update({
      ...(patch.title !== undefined && { title: patch.title }),
      ...(patch.pageStart !== undefined && { page_start: patch.pageStart }),
      ...(patch.pageEnd !== undefined && { page_end: patch.pageEnd }),
    })
    .eq('id', id);
  if (result.error) unwrap(result as never, 'unité');
}

/** Marque « en cours » sans écraser un statut déjà plus avancé. */
export async function markStartedIfUntouched(id: UnitId): Promise<void> {
  const db = await createClient();
  await db.from('units').update({ status: 'en_cours' }).eq('id', id).eq('status', 'a_lire');
}
