import 'server-only';
import { createClient } from '../supabase/server';
import { unwrapList } from './errors';
import type { BookId } from '@/core/domain/ids';
import type { SummaryLine } from '@/core/domain/review';



/**
 * Vue révision. La sélection (champs de synthèse, unités terminées) est portée
 * par la vue SQL unit_summaries : impossible d'y faire entrer une explication
 * du tuteur par erreur.
 */
export async function listSummaries(bookId: BookId): Promise<SummaryLine[]> {
  const db = await createClient();
  const result = await db
    .from('unit_summaries')
    .select('unit_number, unit_title, field_label, field_position, content, completed_at')
    .eq('book_id', bookId)
    .order('unit_number')
    .order('field_position');

  return unwrapList(result, 'révision')
    .filter((row) => row.content !== null && row.content.trim().length > 0)
    .map((row) => ({
      unitNumber: row.unit_number,
      unitTitle: row.unit_title,
      fieldLabel: row.field_label,
      content: row.content!,
      completedAt: row.completed_at,
    }));
}
