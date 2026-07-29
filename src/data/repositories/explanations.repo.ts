import 'server-only';
import { createClient } from '../supabase/server';
import { unwrapList } from './errors';
import type { UnitId } from '@/core/domain/ids';
import type { Explanation } from '@/core/domain/explanation';



export async function listByUnit(unitId: UnitId): Promise<Explanation[]> {
  const db = await createClient();
  const result = await db
    .from('explanations')
    .select('id, question, excerpt, answer, page, created_at')
    .eq('unit_id', unitId)
    .order('created_at', { ascending: false })
    .limit(20);

  return unwrapList(result, 'explications').map((row) => ({
    id: row.id,
    question: row.question,
    excerpt: row.excerpt,
    answer: row.answer,
    page: row.page,
    createdAt: row.created_at,
  }));
}

export async function save(input: {
  unitId: UnitId; question: string; excerpt: string | null;
  answer: string; page: number | null; model: string;
}): Promise<void> {
  const db = await createClient();
  await db.from('explanations').insert({
    unit_id: input.unitId,
    question: input.question,
    excerpt: input.excerpt,
    answer: input.answer,
    page: input.page,
    model: input.model,
  });
}
