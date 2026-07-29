import type { FieldId, TemplateId } from './ids';

export type FieldInput = 'text' | 'textarea' | 'list';

export interface TemplateField {
  readonly id: FieldId;
  readonly key: string;
  readonly label: string;
  readonly hint: string | null;
  readonly input: FieldInput;
  readonly position: number;
  readonly isSummary: boolean;
  readonly isRequired: boolean;
}

export interface NoteTemplate {
  readonly id: TemplateId;
  readonly name: string;
  readonly description: string | null;
  readonly isSystem: boolean;
  readonly fields: readonly TemplateField[];
}

/**
 * Champ repris dans la vue révision. Un modèle sans champ de synthèse est
 * valide en base mais ne produit pas de révision : on retombe sur le premier
 * champ plutôt que d'afficher une page vide.
 */
export function summaryField(template: NoteTemplate): TemplateField | null {
  return template.fields.find((f) => f.isSummary) ?? template.fields[0] ?? null;
}
