'use client';
import { useCallback, useId, useRef } from 'react';
import { saveNote } from '@/app/actions/notes.actions';
import { useAutosave } from '@/lib/hooks/use-autosave';
import { Hint, Label } from '@/components/ui/field';
import { SaveIndicator } from './save-indicator';
import type { TemplateField } from '@/core/domain/template';
import type { UnitId } from '@/core/domain/ids';

/**
 * Un champ de fiche. Non contrôlé (defaultValue) : React ne réécrit jamais la
 * valeur pendant la frappe, ce qui élimine la classe de bugs la plus pénible
 * d'un éditeur autosauvegardé.
 */
export function NoteField({
  unitId,
  field,
  initialValue,
}: {
  unitId: UnitId;
  field: TemplateField;
  initialValue: string;
}) {
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);

  const persist = useCallback(
    async (content: string) => {
      const result = await saveNote({ unitId, fieldKey: field.key, content });
      return result.ok ? { ok: true } : { ok: false, error: result.error };
    },
    [unitId, field.key],
  );

  const { state, change } = useAutosave(initialValue, { onSave: persist });

  // Hauteur suivant le contenu : pas de barre de défilement dans un champ.
  const grow = () => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 80)}px`;
  };

  return (
    <div className="border-t border-ink-700 pt-4 first:border-t-0 first:pt-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {field.label}
          {field.isSummary && (
            <span
              className="ml-2 text-[10px] font-normal uppercase tracking-wider text-patina-400"
              title="Ce champ apparaît dans la révision"
            >
              synthèse
            </span>
          )}
        </Label>
        <SaveIndicator state={state} />
      </div>

      <textarea
        id={id}
        ref={textarea}
        defaultValue={initialValue}
        rows={3}
        spellCheck
        onChange={(event) => {
          grow();
          change(event.target.value);
        }}
        onFocus={grow}
        placeholder={field.hint ?? ''}
        className="w-full resize-none rounded-md border border-ink-600 bg-ink-850 px-3 py-2
                   font-serif text-[15px] leading-relaxed text-paper-50
                   placeholder:font-sans placeholder:text-[13px] placeholder:text-paper-600
                   focus:border-patina-600 focus:outline-none focus:ring-1 focus:ring-patina-600"
      />

      {field.hint && <Hint>{field.hint}</Hint>}
    </div>
  );
}
