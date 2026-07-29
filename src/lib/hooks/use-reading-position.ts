'use client';
import { useEffect, useRef } from 'react';
import { saveReadingPosition } from '@/app/actions/notes.actions';
import type { BookId } from '@/core/domain/ids';

/**
 * Mémorisation de la page courante, avec le même soin que la sauvegarde des
 * notes : différée pour ne pas écrire à chaque page tournée, mais vidée au
 * démontage et au passage en arrière-plan.
 *
 * Sans ce vidage, quitter la lecture dans la seconde et demie qui suit un
 * changement de page perdait la position. En plein écran, où l'on sort d'une
 * touche, le cas devient fréquent.
 */

const SAVE_DELAY_MS = 1500;

export function useReadingPosition(bookId: BookId, page: number): void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<number | null>(null);
  // Initialisé à la page reçue du serveur : la réécrire à l'ouverture serait
  // une requête pour rien.
  const lastSaved = useRef<number>(page);

  const bookRef = useRef(bookId);
  bookRef.current = bookId;

  useEffect(() => {
    const flush = () => {
      const value = pending.current;
      if (value === null || value === lastSaved.current) return;
      lastSaved.current = value;
      void saveReadingPosition({ bookId: bookRef.current, page: value });
    };

    pending.current = page;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);

    // visibilitychange et pagehide plutôt que beforeunload : seuls événements
    // fiables quand on bascule d'application sur mobile.
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);

    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [page]);
}
