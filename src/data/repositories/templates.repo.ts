import 'server-only';
import { createClient } from '../supabase/server';
import { toTemplate } from '../mappers';
import { unwrap, unwrapList } from './errors';
import type { TemplateId } from '@/core/domain/ids';
import type { NoteTemplate } from '@/core/domain/template';

const TEMPLATE_SELECT =
  'id, user_id, name, description, is_system, created_at, updated_at, template_fields(id, template_id, key, label, hint, input, position, is_summary, is_required)' as const;

type Row = Parameters<typeof toTemplate>[0] & {
  template_fields: Parameters<typeof toTemplate>[1];
};

export async function list(): Promise<NoteTemplate[]> {
  const db = await createClient();
  const result = await db.from('note_templates').select(TEMPLATE_SELECT).order('created_at');
  return (unwrapList(result, 'modèles') as unknown as Row[]).map((r) =>
    toTemplate(r, r.template_fields),
  );
}

export async function findById(id: TemplateId): Promise<NoteTemplate> {
  const db = await createClient();
  const result = await db.from('note_templates').select(TEMPLATE_SELECT).eq('id', id).single();
  const row = unwrap(result, 'modèle') as unknown as Row;
  return toTemplate(row, row.template_fields);
}
