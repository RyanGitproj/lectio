'use client';
import { useSyncExternalStore } from 'react';

/**
 * useSyncExternalStore plutôt que useState + useEffect : pas de rendu
 * intermédiaire avec la mauvaise valeur, donc pas de scintillement au montage.
 * Le serveur rend la version mobile (getServerSnapshot = false) : c'est
 * l'hypothèse la plus sûre, le mobile ne charge alors jamais le lecteur PDF.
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

export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');
