import 'server-only';
import { createClient } from '../supabase/server';
import { unwrapList } from './errors';
import { asBookId, asUnitId } from '@/core/domain/ids';
import type { BookId, UnitId } from '@/core/domain/ids';

export interface SearchHit {
  readonly unitId: UnitId;
  readonly bookId: BookId;
  readonly bookTitle: string;
  readonly unitLabel: string;
  readonly unitNumber: number;
  readonly unitTitle: string | null;
  readonly fieldKey: string;
  readonly headline: string;
}

/** Délègue à la fonction SQL search_notes : le classement reste en base. */
export async function search(query: string, limit = 40): Promise<SearchHit[]> {
  const db = await createClient();
  const result = await db.rpc('search_notes', { p_query: query, p_limit: limit });

  return unwrapList(result, 'recherche').map((row) => ({
    unitId: asUnitId(row.unit_id),
    bookId: asBookId(row.book_id),
    bookTitle: row.book_title,
    unitLabel: row.unit_label,
    unitNumber: row.unit_number,
    unitTitle: row.unit_title,
    fieldKey: row.field_key,
    headline: row.headline,
  }));
}
