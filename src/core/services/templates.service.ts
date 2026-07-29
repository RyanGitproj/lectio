import 'server-only';
import * as templatesRepo from '@/data/repositories/templates.repo';
import type { NoteTemplate } from '@/core/domain/template';

export async function listTemplates(): Promise<readonly NoteTemplate[]> {
  return templatesRepo.list();
}
