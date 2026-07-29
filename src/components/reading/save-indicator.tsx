'use client';
import type { SaveState } from '@/lib/hooks/use-autosave';

const TIME = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Discret quand tout va bien, visible quand ça ne va pas. */
export function SaveIndicator({ state }: { state: SaveState }) {
  if (state.status === 'idle') return null;

  if (state.status === 'error') {
    return (
      <span role="alert" className="text-xs text-red-400">
        {state.message}
      </span>
    );
  }

  const label =
    state.status === 'saved'
      ? `enregistré à ${TIME.format(state.at)}`
      : state.status === 'saving'
        ? 'enregistrement…'
        : 'modifié';

  return (
    <span aria-live="polite" className="text-xs text-paper-600">
      {label}
    </span>
  );
}
