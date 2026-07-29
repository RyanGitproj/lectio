'use client';
import { useSyncExternalStore } from 'react';

/**
 * useSyncExternalStore plutôt que useState + useEffect : pas de rendu
 * intermédiaire avec la mauvaise valeur, donc pas de scintillement au montage.
 * L'instantané serveur vaut false.
 *
 * À n'utiliser que pour piloter un comportement, jamais une structure : un
 * arbre JSX choisi selon la largeur se démonte au moindre redimensionnement,
 * ce qui perdait la page courante et la saisie en cours sur l'écran de lecture.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
