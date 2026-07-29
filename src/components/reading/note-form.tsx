'use client';
import { useState, useTransition } from 'react';
import { setUnitStatus } from '@/app/actions/notes.actions';
import { Button } from '@/components/ui/button';
import { NoteField } from './note-field';
import type { NoteMap } from '@/core/domain/note';
import type { NoteTemplate } from '@/core/domain/template';
import type { Unit } from '@/core/domain/unit';
import type { BookId } from '@/core/domain/ids';

export function NoteForm({
  bookId,
  unit,
  template,
  notes,
}: {
  bookId: BookId;
  unit: Unit;
  template: NoteTemplate | null;
  notes: NoteMap;
}) {
  const [status, setStatus] = useState(unit.status);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggleDone = () => {
    const next = status === 'termine' ? 'en_cours' : 'termine';
    setStatus(next); // optimiste : le bouton ne doit pas attendre le réseau
    setError(null);

    startTransition(async () => {
      const result = await setUnitStatus({ unitId: unit.id, bookId, status: next });
      if (!result.ok) {
        setStatus(unit.status);
        setError(result.error);
      }
    });
  };

  if (!template || template.fields.length === 0) {
    return (
      <p className="text-sm text-paper-400">
        Ce livre n&apos;a pas de modèle de fiche. Choisissez-en un dans les réglages du livre.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {template.fields.map((field) => (
        <NoteField
          key={field.key}
          unitId={unit.id}
          field={field}
          initialValue={notes[field.key] ?? ''}
        />
      ))}

      <div className="sticky bottom-0 -mx-4 border-t border-ink-700 bg-ink-900/95 px-4 py-3 backdrop-blur">
        {error && (
          <p role="alert" className="mb-2 text-xs text-red-400">
            {error}
          </p>
        )}
        <Button
          variant={status === 'termine' ? 'ghost' : 'primary'}
          onClick={toggleDone}
          disabled={pending}
          className="w-full"
        >
          {status === 'termine' ? 'Rouvrir cette unité' : 'Marquer comme terminé'}
        </Button>
      </div>
    </div>
  );
}
