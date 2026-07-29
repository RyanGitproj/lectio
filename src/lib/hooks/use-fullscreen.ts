'use client';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Plein écran natif du navigateur, en complément de l'immersif interne.
 *
 * L'état dérive exclusivement de `document.fullscreenElement` : la sortie peut
 * venir d'Échap, de F11, de la pastille du navigateur ou du système, autant de
 * chemins qui ne passent par aucun de nos gestionnaires. Un booléen posé au
 * clic se désynchroniserait au premier Échap.
 *
 * Safari sur iPhone n'expose pas l'API hors vidéo : `supported` y est faux et
 * l'appelant n'affiche simplement pas le bouton. L'immersif interne suffit.
 */

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void>;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void>;
};

export interface Fullscreen {
  readonly supported: boolean;
  readonly active: boolean;
  toggle: () => void;
}

function subscribe(notify: () => void): () => void {
  document.addEventListener('fullscreenchange', notify);
  document.addEventListener('webkitfullscreenchange', notify);
  return () => {
    document.removeEventListener('fullscreenchange', notify);
    document.removeEventListener('webkitfullscreenchange', notify);
  };
}

function currentElement(): Element | null {
  const doc = document as FullscreenDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function useFullscreen(ref: React.RefObject<HTMLElement | null>): Fullscreen {
  const active = useSyncExternalStore(
    subscribe,
    () => currentElement() !== null,
    () => false,
  );

  // Mesuré après montage : `document` n'existe pas au rendu serveur, et lire
  // la capacité pendant le premier rendu client casserait l'hydratation.
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    const doc = document as FullscreenDocument;
    const element = ref.current as FullscreenElement | null;
    setSupported(
      Boolean(
        (document.fullscreenEnabled || doc.webkitFullscreenEnabled) &&
          (element?.requestFullscreen || element?.webkitRequestFullscreen),
      ),
    );
  }, [ref]);

  const toggle = useCallback(() => {
    const doc = document as FullscreenDocument;
    const element = ref.current as FullscreenElement | null;
    if (!element) return;

    // Appel synchrone : l'activation utilisateur est perdue après un await,
    // et la promesse rejette silencieusement si le navigateur refuse.
    if (currentElement() !== null) {
      const exit = document.exitFullscreen?.bind(document) ?? doc.webkitExitFullscreen;
      void exit?.call(document)?.catch(() => undefined);
      return;
    }

    const request = element.requestFullscreen ?? element.webkitRequestFullscreen;
    void request?.call(element)?.catch(() => undefined);
  }, [ref]);

  return { supported, active, toggle };
}
