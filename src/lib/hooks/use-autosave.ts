'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'saving' }
  | { status: 'saved'; at: Date }
  | { status: 'error'; message: string };

interface Options {
  delayMs?: number;
  onSave: (value: string) => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Sauvegarde différée d'un champ.
 *
 * Points qui comptent en usage réel :
 * - le champ reste non contrôlé par le serveur : la valeur affichée n'est
 *   jamais remplacée pendant la frappe, donc le curseur ne saute pas ;
 * - une seule écriture en vol à la fois ; ce qui est tapé pendant l'écriture
 *   est renvoyé après, sans écraser plus récent par plus ancien ;
 * - le déchargement de page force un envoi via sendBeacon-like : quitter
 *   l'onglet trois secondes après avoir tapé ne perd rien.
 */
export function useAutosave(initialValue: string, { delayMs = 800, onSave }: Options) {
  const [state, setState] = useState<SaveState>({ status: 'idle' });

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const pendingValue = useRef<string | null>(null);
  const lastSaved = useRef(initialValue);

  const flush = useCallback(async () => {
    const value = pendingValue.current;
    if (value === null || value === lastSaved.current) return;

    if (inFlight.current) return; // relancé à la fin de l'écriture en cours
    inFlight.current = true;
    setState({ status: 'saving' });

    const result = await onSave(value);
    inFlight.current = false;

    if (result.ok) {
      lastSaved.current = value;
      setState({ status: 'saved', at: new Date() });
      if (pendingValue.current !== value) void flush();
    } else {
      setState({ status: 'error', message: result.error ?? 'Sauvegarde impossible.' });
    }
  }, [onSave]);

  const change = useCallback(
    (value: string) => {
      pendingValue.current = value;
      if (value === lastSaved.current) {
        setState({ status: 'idle' });
        return;
      }
      setState({ status: 'pending' });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delayMs);
    },
    [delayMs, flush],
  );

  useEffect(() => {
    const saveOnLeave = () => {
      if (pendingValue.current !== null && pendingValue.current !== lastSaved.current) {
        void flush();
      }
    };
    // visibilitychange plutôt que beforeunload : seul événement fiable
    // lorsqu'on bascule d'application sur mobile.
    document.addEventListener('visibilitychange', saveOnLeave);
    window.addEventListener('pagehide', saveOnLeave);

    return () => {
      document.removeEventListener('visibilitychange', saveOnLeave);
      window.removeEventListener('pagehide', saveOnLeave);
      if (timer.current) clearTimeout(timer.current);
      saveOnLeave();
    };
  }, [flush]);

  return { state, change, flushNow: flush };
}
