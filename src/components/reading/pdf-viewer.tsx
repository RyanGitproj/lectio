'use client';
import { useCallback, useEffect, useRef } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { computeFitScale } from '@/lib/utils/pdf-fit';

// Le worker est servi depuis le bundle : pas de CDN, donc pas de rupture
// si le réseau filtre les domaines tiers.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

/** Amortissement du redimensionnement : un rendu par salve, pas par pixel. */
const RESIZE_SETTLE_MS = 120;
const RESIZE_MIN_DELTA_PX = 8;

export type ViewerStatus = 'loading' | 'ready' | 'error';

/** Ce que pdf.js renvoie de `render()`, réduit à ce dont on se sert. */
type RenderTaskLike = { cancel: () => void; promise: Promise<unknown> };

interface Props {
  /** URL signée. Change à chaque revalidation serveur, d'où `documentKey`. */
  url: string;
  /**
   * Identité stable du document. L'URL signée est régénérée à chaque rendu
   * serveur : s'y fier ferait recharger tout le PDF à chaque question au tuteur.
   */
  documentKey: string;
  page: number;
  zoom: number;
  /** Conteneur défilable, détenu par le parent : le geste y lit son débordement. */
  scrollRef: React.RefObject<HTMLDivElement | null>;
  /** Détenue par le parent, qui y écrit le suivi du doigt pendant un glissement. */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onDocumentLoad: (pageCount: number) => void;
  onPageText: (value: { page: number; text: string }) => void;
  onStatusChange: (status: ViewerStatus) => void;
}

/**
 * Rendu d'une page sur canvas.
 *
 * Composant contrôlé : la page et le zoom viennent du parent, qui porte les
 * commandes. Une seule page est en mémoire à la fois ; le défilement continu
 * sur un livre de 300 pages sature un téléphone.
 *
 * À zoom 1 la page tient entière et le conteneur ne défile pas ; au-delà, il
 * défile, ce qui est exactement le test utilisé pour arbitrer le glissement.
 */
export function PdfViewer({
  url,
  documentKey,
  page,
  zoom,
  scrollRef,
  canvasRef,
  onDocumentLoad,
  onPageText,
  onStatusChange,
}: Props) {
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const renderTask = useRef<RenderTaskLike | null>(null);
  /** Invalide les rendus dépassés : deux rendus concurrents cassent le canvas. */
  const renderGen = useRef(0);
  const lastRendered = useRef<{ page: number; zoom: number } | null>(null);

  // Valeurs lues par les effets sans les faire dépendre d'elles.
  const urlRef = useRef(url);
  urlRef.current = url;
  const pageRef = useRef(page);
  pageRef.current = page;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const onDocumentLoadRef = useRef(onDocumentLoad);
  onDocumentLoadRef.current = onDocumentLoad;
  const onPageTextRef = useRef(onPageText);
  onPageTextRef.current = onPageText;
  const onStatusRef = useRef(onStatusChange);
  onStatusRef.current = onStatusChange;

  const render = useCallback(async () => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const container = scrollRef.current;
    if (!doc || !canvas || !container) return;

    // Annulation synchrone, avant le moindre await : sinon un second appel
    // entrant pendant getPage() ne trouve rien à annuler et les deux rendus
    // se disputent le même canvas.
    const generation = ++renderGen.current;
    renderTask.current?.cancel();
    renderTask.current = null;

    const wanted = pageRef.current;
    const scale = zoomRef.current;

    try {
      const pdfPage = await doc.getPage(wanted);
      if (generation !== renderGen.current) return;

      const unscaled = pdfPage.getViewport({ scale: 1 });
      const fit = computeFitScale({
        containerWidth: container.clientWidth,
        containerHeight: container.clientHeight,
        pageWidth: unscaled.width,
        pageHeight: unscaled.height,
      });
      // Conteneur masqué ou pas encore mesuré : ne rien peindre plutôt que
      // de calculer une échelle négative.
      if (fit === null) return;

      // Le zoom sur place ne doit pas renvoyer la vue en haut à gauche.
      const previous = lastRendered.current;
      const keepCenter = previous !== null && previous.page === wanted && previous.zoom !== scale;
      const centerX =
        container.scrollWidth > 0
          ? (container.scrollLeft + container.clientWidth / 2) / container.scrollWidth
          : 0.5;
      const centerY =
        container.scrollHeight > 0
          ? (container.scrollTop + container.clientHeight / 2) / container.scrollHeight
          : 0.5;

      const viewport = pdfPage.getViewport({ scale: fit * scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const context = canvas.getContext('2d');
      if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const task = pdfPage.render({ canvasContext: context, viewport }) as RenderTaskLike;
      renderTask.current = task;
      await task.promise;
      if (generation !== renderGen.current) return;

      lastRendered.current = { page: wanted, zoom: scale };
      if (keepCenter) {
        container.scrollLeft = centerX * container.scrollWidth - container.clientWidth / 2;
        container.scrollTop = centerY * container.scrollHeight - container.clientHeight / 2;
      } else {
        container.scrollTo({ top: 0, left: 0 });
      }

      // Couche texte conservée en mémoire pour le tuteur, sans surcouche DOM :
      // la sélection native reste celle du système sur mobile. Le numéro de
      // page voyage avec le texte, sinon « Expliquer » a un tour de retard.
      const content = await pdfPage.getTextContent();
      if (generation !== renderGen.current) return;
      onPageTextRef.current({
        page: wanted,
        text: content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim(),
      });
    } catch (error) {
      // Un rendu annulé n'est pas une panne : il a été remplacé.
      if (generation !== renderGen.current) return;
      if (error instanceof Error && error.name === 'RenderingCancelledException') return;
      console.error('[pdf] rendu impossible', error);
      onStatusRef.current('error');
    }
  }, [canvasRef, scrollRef]);

  // Chargement du document. Dépend de l'identité stable, pas de l'URL signée.
  useEffect(() => {
    let cancelled = false;
    onStatusRef.current('loading');
    lastRendered.current = null;

    const task = pdfjs.getDocument({ url: urlRef.current, withCredentials: false });

    task.promise.then(
      (doc) => {
        if (cancelled) return void doc.destroy();
        docRef.current = doc;
        onDocumentLoadRef.current(doc.numPages);
        onStatusRef.current('ready');
        // Le premier rendu est parti avant que le document n'existe : il faut
        // le relancer ici, sinon le canvas reste à sa taille par défaut.
        void render();
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error('[pdf] ouverture impossible', error);
        onStatusRef.current('error');
      },
    );

    return () => {
      cancelled = true;
      renderGen.current += 1;
      renderTask.current?.cancel();
      renderTask.current = null;
      void task.destroy();
      void docRef.current?.destroy();
      docRef.current = null;
    };
  }, [documentKey, render]);

  useEffect(() => {
    void render();
  }, [page, zoom, documentKey, render]);

  // Observe le conteneur, pas la fenêtre : sa largeur change aussi quand la
  // fiche s'ouvre. Amorti, sinon chaque image d'un redimensionnement relance
  // un décodage de page complet.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    let settle: ReturnType<typeof setTimeout> | null = null;
    let frame = 0;
    let lastWidth = container.clientWidth;
    let lastHeight = container.clientHeight;

    const observer = new ResizeObserver(() => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (
        Math.abs(width - lastWidth) < RESIZE_MIN_DELTA_PX &&
        Math.abs(height - lastHeight) < RESIZE_MIN_DELTA_PX
      ) {
        return;
      }
      lastWidth = width;
      lastHeight = height;

      if (settle) clearTimeout(settle);
      settle = setTimeout(() => {
        frame = requestAnimationFrame(() => void render());
      }, RESIZE_SETTLE_MS);
    });

    observer.observe(container);
    return () => {
      observer.disconnect();
      if (settle) clearTimeout(settle);
      cancelAnimationFrame(frame);
    };
  }, [render, scrollRef]);

  return (
    <canvas
      ref={canvasRef}
      className="m-auto block select-none rounded-sm bg-white"
      aria-label={`Page ${page}`}
    />
  );
}
