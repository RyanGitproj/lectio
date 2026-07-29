'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Visibilité des commandes de lecture.
 *
 * Les barres s'effacent d'elles-mêmes pour laisser la page seule à l'écran,
 * mais jamais tant qu'un verrou est posé : on ne masque pas une commande qui
 * a le focus clavier, ni le survol de la souris, ni un panneau ouvert.
 * Sans ces verrous, l'auto-masquage rend l'interface inutilisable au clavier.
 */

const HIDE_DELAY_MS = 2600;
/** Premier affichage plus long : l'utilisateur découvre où sont les commandes. */
const FIRST_HIDE_DELAY_MS = 4500;

export type HoldReason = 'focus' | 'hover' | 'panel' | 'menu' | 'loading';

export interface AutoHide {
  readonly visible: boolean;
  /** Affiche et relance le compte à rebours. Idempotent. */
  wake: (delayMs?: number) => void;
  /** Bascule, utilisé par le tap sur la page. */
  toggle: () => void;
  setHold: (reason: HoldReason, active: boolean) => void;
}

export function useAutoHide(delayMs: number = HIDE_DELAY_MS): AutoHide {
  const [visible, setVisible] = useState(true);

  const visibleRef = useRef(true);
  const holds = useRef<Set<HoldReason>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const show = useCallback(() => {
    visibleRef.current = true;
    setVisible(true);
  }, []);

  const hide = useCallback(() => {
    visibleRef.current = false;
    setVisible(false);
  }, []);

  /** Ne programme rien tant qu'un verrou est actif. */
  const countdown = useCallback(
    (delay: number) => {
      clear();
      if (holds.current.size > 0) return;
      timer.current = setTimeout(hide, delay);
    },
    [clear, hide],
  );

  const wake = useCallback(
    (delay: number = delayMs) => {
      show();
      countdown(delay);
    },
    [countdown, delayMs, show],
  );

  const toggle = useCallback(() => {
    if (visibleRef.current) {
      if (holds.current.size > 0) return;
      clear();
      hide();
      return;
    }
    wake();
  }, [clear, hide, wake]);

  const setHold = useCallback(
    (reason: HoldReason, active: boolean) => {
      if (active) {
        holds.current.add(reason);
        clear();
        show();
        return;
      }
      holds.current.delete(reason);
      countdown(delayMs);
    },
    [clear, countdown, delayMs, show],
  );

  useEffect(() => {
    wake(FIRST_HIDE_DELAY_MS);
    return clear;
  }, [clear, wake]);

  return { visible, wake, toggle, setHold };
}
