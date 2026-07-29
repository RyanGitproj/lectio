import 'server-only';
import { createClient } from '../supabase/server';
import { toNote } from '../mappers';
import { unwrap, unwrapList } from './errors';
import type { BookId, UnitId } from '@/core/domain/ids';
import type { Note } from '@/core/domain/note';

const NOTE_COLUMNS =
  'id, unit_id, field_key, field_id, content, created_at, updated_at' as const;

export async function listByUnit(unitId: UnitId): Promise<Note[]> {
  const db = await createClient();
  const result = await db.from('notes').select(NOTE_COLUMNS).eq('unit_id', unitId);
  return unwrapList(result, 'notes').map(toNote);
}

/**
 * Écriture d'un champ. S'appuie sur la contrainte unique (unit_id, field_key) :
 * un seul aller-retour, pas de lecture préalable, pas de course entre deux
 * sauvegardes automatiques rapprochées.
 */
export async function save(
  unitId: UnitId,
  fieldKey: string,
  content: string,
): Promise<string> {
  const db = await createClient();
  const result = await db
    .from('notes')
    .upsert({ unit_id: unitId, field_key: fieldKey, content }, { onConflict: 'unit_id,field_key' })
    .select('updated_at')
    .single();

  return unwrap(result, 'note').updated_at;
}

/** Toutes les notes d'un livre, pour l'export et le contexte du tuteur. */
export async function listByBook(bookId: BookId): Promise<Map<number, Note[]>> {
  const db = await createClient();
  const result = await db
    .from('notes')
    .select('id, unit_id, field_key, field_id, content, created_at, updated_at, units!inner(number, book_id)')
    .eq('units.book_id', bookId);

  const rows = unwrapList(result, 'notes du livre') as unknown as Array<
    Parameters<typeof toNote>[0] & { units: { number: number } }
  >;

  const byUnit = new Map<number, Note[]>();
  for (const row of rows) {
    const list = byUnit.get(row.units.number) ?? [];
    list.push(toNote(row));
    byUnit.set(row.units.number, list);
  }
  return byUnit;
}
