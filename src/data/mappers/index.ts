/**
 * Frontière entre le schéma SQL (snake_case, nullable partout) et le domaine
 * (camelCase, invariants explicites). Aucune ligne brute ne franchit cette
 * couche : le reste de l'application ignore la forme des tables.
 */
import type { Database } from '../supabase/database.types';
import type { Book, BookProgress, BookWithProgress } from '@/core/domain/book';
import type { Note } from '@/core/domain/note';
import type { NoteTemplate, TemplateField } from '@/core/domain/template';
import type { Unit } from '@/core/domain/unit';
import { asBookId, asTemplateId, asUnitId } from '@/core/domain/ids';
import type { FieldId } from '@/core/domain/ids';

type Tables = Database['public']['Tables'];
type Views = Database['public']['Views'];

export function toBook(row: Tables['books']['Row']): Book {
  return {
    id: asBookId(row.id),
    templateId: row.template_id ? asTemplateId(row.template_id) : null,
    title: row.title,
    author: row.author,
    unitLabel: row.unit_label,
    totalUnits: row.total_units,
    minutesPerUnit: row.minutes_per_unit,
    pdfPath: row.pdf_path,
    pdfPageCount: row.pdf_page_count,
    pdfPageOffset: row.pdf_page_offset,
    lastPageRead: row.last_page_read,
    status: row.status,
    position: row.position,
  };
}

export function toProgress(row: Views['book_progress']['Row']): BookProgress {
  return {
    unitsTotal: row.units_total,
    unitsDone: row.units_done,
    unitsInProgress: row.units_in_progress,
    percent: row.percent,
    minutesLeft: row.minutes_left,
    lastCompletedAt: row.last_completed_at,
  };
}

export function toBookWithProgress(
  book: Tables['books']['Row'],
  progress: BookProgress,
): BookWithProgress {
  return { ...toBook(book), progress };
}

export function toUnit(row: Tables['units']['Row']): Unit {
  return {
    id: asUnitId(row.id),
    bookId: asBookId(row.book_id),
    number: row.number,
    title: row.title,
    status: row.status,
    pageStart: row.page_start,
    pageEnd: row.page_end,
    completedAt: row.completed_at,
  };
}

export function toNote(row: Tables['notes']['Row']): Note {
  return {
    unitId: asUnitId(row.unit_id),
    fieldKey: row.field_key,
    content: row.content,
    updatedAt: row.updated_at,
  };
}

export function toTemplateField(row: Tables['template_fields']['Row']): TemplateField {
  return {
    id: row.id as FieldId,
    key: row.key,
    label: row.label,
    hint: row.hint,
    input: row.input,
    position: row.position,
    isSummary: row.is_summary,
    isRequired: row.is_required,
  };
}

export function toTemplate(
  row: Tables['note_templates']['Row'],
  fields: readonly Tables['template_fields']['Row'][],
): NoteTemplate {
  return {
    id: asTemplateId(row.id),
    name: row.name,
    description: row.description,
    isSystem: row.is_system,
    fields: [...fields].sort((a, b) => a.position - b.position).map(toTemplateField),
  };
}
