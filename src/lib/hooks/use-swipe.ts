'use client';
import { useEffect, useRef } from 'react';
import { commitSwipe, dragOffset, isEdgeStart, isTap, lockDirection } from '@/lib/utils/gesture';

/**
 * Glissement horizontal pour tourner la page, et tap pour révéler les
 * commandes. Une seule machine à états pour les deux : l'exclusion est alors
 * garantie par construction, un tap ne peut pas être aussi un glissement.
 *
 * Les écouteurs sont posés à la main plutôt que par des props React : React
 * enregistre `touchmove` en passif, un `preventDefault()` y serait ignoré en
 * silence, et il faut pouvoir bloquer le défilement une fois la direction
 * horizontale décidée.
 */

/** Fenêtre de mesure de la vitesse : une hésitation en début de geste ne doit
 *  pas noyer l'élan final. */
const VELOCITY_WINDOW_MS = 50;

export interface SwipeHandlers {
  onTurn: (delta: -1 | 1) => void;
  onTap: () => void;
  /** Consulté au début du geste. false laisse le conteneur défiler. */
  canTurn: () => boolean;
  /** true quand il n'y a pas de page dans ce sens : le geste bute. */
  isBlocked: (delta: -1 | 1) => boolean;
  /** Suivi du doigt, écrit directement dans le DOM par l'appelant. */
  onDrag: (offset: number) => void;
}

type Phase = 'idle' | 'undecided' | 'horizontal' | 'abandoned';

export function useSwipe(
  ref: React.RefObject<HTMLElement | null>,
  handlers: SwipeHandlers,
  enabled = true,
): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;

    let phase: Phase = 'idle';
    let startX = 0;
    let startY = 0;
    let startedAt = 0;
    let recentX = 0;
    let recentAt = 0;
    let turnable = false;

    const reset = () => {
      phase = 'idle';
      handlersRef.current.onDrag(0);
    };

    const onTouchStart = (event: TouchEvent) => {
      // Un second doigt : c'est un pincement, pas un glissement.
      if (event.touches.length !== 1) {
        phase = 'abandoned';
        handlersRef.current.onDrag(0);
        return;
      }
      const touch = event.touches[0];
      if (!touch) return;

      // Les barres gèrent leurs propres appuis.
      if (event.target instanceof Element && event.target.closest('[data-reader-chrome]')) {
        phase = 'abandoned';
        return;
      }
      // Un geste parti du bord est confisqué par le navigateur (retour arrière).
      if (isEdgeStart(touch.clientX - element.getBoundingClientRect().left, element.clientWidth)) {
        phase = 'abandoned';
        return;
      }

      phase = 'undecided';
      startX = touch.clientX;
      startY = touch.clientY;
      startedAt = event.timeStamp;
      recentX = touch.clientX;
      recentAt = event.timeStamp;
      // Évalué une fois : lire scrollWidth à chaque mouvement forcerait un
      // recalcul de mise en page à 60 Hz.
      turnable = handlersRef.current.canTurn();
    };

    const onTouchMove = (event: TouchEvent) => {
      if (phase === 'idle' || phase === 'abandoned') return;
      if (event.touches.length !== 1) {
        phase = 'abandoned';
        handlersRef.current.onDrag(0);
        return;
      }
      const touch = event.touches[0];
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (phase === 'undecided') {
        const direction = lockDirection(dx, dy);
        if (direction === 'undecided') return;
        if (direction === 'vertical' || !turnable) {
          phase = 'abandoned';
          return;
        }
        phase = 'horizontal';
      }

      if (event.timeStamp - recentAt > VELOCITY_WINDOW_MS) {
        recentX = touch.clientX;
        recentAt = event.timeStamp;
      }

      // La direction est tranchée : le conteneur ne doit plus défiler.
      if (event.cancelable) event.preventDefault();

      const delta: -1 | 1 = dx < 0 ? 1 : -1;
      handlersRef.current.onDrag(dragOffset(dx, handlersRef.current.isBlocked(delta)));
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (phase === 'abandoned') {
        // Attendre que tous les doigts soient levés, sinon la fin d'un
        // pincement ressemble à un glissement.
        if (event.touches.length === 0) reset();
        return;
      }
      if (phase === 'idle') return;

      const touch = event.changedTouches[0];
      const wasHorizontal = phase === 'horizontal';
      const dx = touch ? touch.clientX - startX : 0;
      const dy = touch ? touch.clientY - startY : 0;
      const durationMs = event.timeStamp - startedAt;
      reset();

      if (!wasHorizontal) {
        if (isTap({ dx, dy, durationMs })) handlersRef.current.onTap();
        return;
      }

      const elapsed = Math.max(1, event.timeStamp - recentAt);
      const endX = touch ? touch.clientX : recentX;
      const decision = commitSwipe({
        dx,
        velocityPxPerMs: (endX - recentX) / elapsed,
        containerWidth: element.clientWidth,
      });
      if (decision !== 0 && !handlersRef.current.isBlocked(decision)) {
        handlersRef.current.onTurn(decision);
      }
    };

    const onTouchCancel = () => {
      phase = 'abandoned';
      handlersRef.current.onDrag(0);
    };

    element.addEventListener('touchstart', onTouchStart, { passive: true });
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('touchend', onTouchEnd, { passive: true });
    element.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      element.removeEventListener('touchstart', onTouchStart);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', onTouchEnd);
      element.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [enabled, ref]);
}
