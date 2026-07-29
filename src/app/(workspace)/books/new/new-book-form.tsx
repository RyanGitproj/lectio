'use client';
import { useActionState, useState } from 'react';
import { createBook } from '@/app/actions/books.actions';
import { Button } from '@/components/ui/button';
import { ErrorText, Hint, Input, Label, Select } from '@/components/ui/field';
import type { NoteTemplate } from '@/core/domain/template';
import type { ActionResult } from '@/app/actions/result';

export function NewBookForm({ templates }: { templates: readonly NoteTemplate[] }) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [state, submit, pending] = useActionState<ActionResult<void> | null, FormData>(
    createBook,
    null,
  );

  const selected = templates.find((t) => t.id === templateId);
  const error = (name: string) => (state && !state.ok ? state.fields?.[name] : undefined);

  return (
    <form action={submit} className="flex flex-col gap-5">
      <div>
        <Label htmlFor="title">Titre</Label>
        <Input id="title" name="title" required className="mt-1.5" />
        {error('title') && <ErrorText>{error('title')}</ErrorText>}
      </div>

      <div>
        <Label htmlFor="author">Auteur</Label>
        <Input id="author" name="author" className="mt-1.5" />
      </div>

      <div>
        <Label htmlFor="templateId">Modèle de fiche</Label>
        <Select
          id="templateId"
          name="templateId"
          value={templateId}
          onChange={(event) => setTemplateId(event.target.value)}
          className="mt-1.5"
        >
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name} · {template.fields.length} champs
            </option>
          ))}
        </Select>
        {selected && (
          <Hint>
            {selected.fields.map((f) => f.label).join(' · ')}
          </Hint>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="unitLabel">Nom d&apos;une unité</Label>
          <Input
            id="unitLabel"
            name="unitLabel"
            defaultValue="chapitre"
            required
            className="mt-1.5"
          />
          <Hint>« loi », « chapitre », « section »…</Hint>
        </div>

        <div>
          <Label htmlFor="totalUnits">Combien</Label>
          <Input
            id="totalUnits"
            name="totalUnits"
            type="number"
            min={1}
            max={999}
            required
            className="mt-1.5"
          />
          {error('totalUnits') && <ErrorText>{error('totalUnits')}</ErrorText>}
        </div>
      </div>

      <div>
        <Label htmlFor="minutesPerUnit">Durée d&apos;une séance (minutes)</Label>
        <Input
          id="minutesPerUnit"
          name="minutesPerUnit"
          type="number"
          min={1}
          max={240}
          defaultValue={15}
          className="mt-1.5 w-28"
        />
        <Hint>Sert à estimer le temps de lecture restant.</Hint>
      </div>

      {state && !state.ok && !state.fields && <ErrorText>{state.error}</ErrorText>}

      <Button type="submit" variant="primary" disabled={pending} className="mt-1 self-start">
        {pending ? 'Création…' : 'Créer le livre'}
      </Button>
    </form>
  );
}
