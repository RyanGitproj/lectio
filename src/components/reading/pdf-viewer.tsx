'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { saveReadingPosition } from '@/app/actions/notes.actions';
import { Button } from '@/components/ui/button';
import type { BookId } from '@/core/domain/ids';

// Le worker est servi depuis le bundle : pas de CDN, donc pas de rupture
// si le réseau filtre les domaines tiers.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

const POSITION_SAVE_DELAY_MS = 1500;
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

/**
 * Rendu page par page sur canvas.
 *
 * Choix : une seule page en mémoire à la fois. Le défilement continu sur un
 * livre de 300 pages sature un téléphone ; la pagination reste par ailleurs
 * plus proche du geste de lecture.
 *
 * Au zoom 1, la page tient entière dans la zone (aucun défilement) ; le
 * défilement n'apparaît que lorsqu'on zoome au-delà.
 */
export function PdfViewer({
  bookId,
  url,
  initialPage,
  pageCount,
  onSelectText,
}: {
  bookId: BookId;
  url: string;
  initialPage: number;
  pageCount: number | null;
  onSelectText?: (text: string, page: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const renderTask = useRef<{ cancel: () => void } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [page, setPage] = useState(initialPage);
  const [total, setTotal] = useState(pageCount ?? 0);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pageText, setPageText] = useState('');

  useEffect(() => {
    let cancelled = false;
    const task = pdfjs.getDocument({ url, withCredentials: false });

    task.promise.then(
      (doc) => {
        if (cancelled) return void doc.destroy();
        docRef.current = doc;
        setTotal(doc.numPages);
        setStatus('ready');
      },
      (error: unknown) => {
        if (!cancelled) {
          console.error('[pdf] ouverture impossible', error);
          setStatus('error');
        }
      },
    );

    return () => {
      cancelled = true;
      void task.destroy();
      void docRef.current?.destroy();
      docRef.current = null;
    };
  }, [url]);

  const render = useCallback(async (pageNumber: number) => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!doc || !canvas || !container) return;

    renderTask.current?.cancel();

    const pdfPage = await doc.getPage(pageNumber);
    const unscaled = pdfPage.getViewport({ scale: 1 });
    // Base : la page entière tient dans la zone (largeur ET hauteur).
    // Le zoom multiplie cette base ; au-delà de 1, la zone défile.
    const fit = Math.min(
      (container.clientWidth - 16) / unscaled.width,
      (container.clientHeight - 16) / unscaled.height,
    );
    const viewport = pdfPage.getViewport({ scale: fit * zoom });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const context = canvas.getContext('2d');
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const task = pdfPage.render({ canvasContext: context, viewport });
    renderTask.current = task;
    await task.promise.catch(() => undefined);

    // Couche texte conservée en mémoire pour le tuteur, sans surcouche DOM :
    // la sélection native reste celle du système sur mobile.
    const content = await pdfPage.getTextContent();
    setPageText(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    );
  }, [zoom]);

  useEffect(() => {
    if (status !== 'ready') return;
    void render(page);

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveReadingPosition({ bookId, page });
    }, POSITION_SAVE_DELAY_MS);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [page, status, render, bookId]);

  // Observe le conteneur, pas la fenêtre : sa largeur change aussi quand la
  // colonne fiche est masquée ou réaffichée.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => void render(page));
    observer.observe(container);
    return () => observer.disconnect();
  }, [page, render]);

  const go = (delta: number) =>
    setPage((current) => Math.min(Math.max(current + delta, 1), total || current));

  const zoomBy = (delta: number) =>
    setZoom((current) =>
      Math.min(Math.max(Math.round((current + delta) * 100) / 100, ZOOM_MIN), ZOOM_MAX),
    );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement &&
          ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (status === 'error') {
    return (
      <div className="rounded-card border border-ink-700 p-6 text-center text-sm text-paper-400">
        Le PDF n&apos;a pas pu être ouvert. Le lien de téléchargement a peut-être expiré :
        rechargez la page.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        {/* flex + m-auto : page centrée quand elle tient, défilement propre
            (bords atteignables) quand le zoom la fait déborder. */}
        <div
          ref={containerRef}
          className="scroll-thin absolute inset-0 flex overflow-auto rounded-card bg-ink-850 p-2"
        >
          {status === 'loading' ? (
            <div className="m-auto text-sm text-paper-600">Ouverture du livre…</div>
          ) : (
            <canvas ref={canvasRef} className="m-auto block rounded-sm bg-white" />
          )}
        </div>

        {status === 'ready' && (
          <div className="absolute right-3 top-3 flex items-center gap-0.5 rounded-full bg-ink-900/85 px-1.5 py-1">
            <button
              onClick={() => zoomBy(-ZOOM_STEP)}
              disabled={zoom <= ZOOM_MIN}
              aria-label="Réduire"
              className="h-7 w-7 rounded-full text-base leading-none text-paper-200
                         transition-colors hover:bg-ink-700 disabled:opacity-40"
            >
              −
            </button>
            <button
              onClick={() => setZoom(1)}
              title="Revenir à la page entière"
              className="min-w-12 px-1 text-center text-[11px] tabular-nums text-paper-400
                         transition-colors hover:text-paper-50"
            >
              {Math.round(zoom * 100)} %
            </button>
            <button
              onClick={() => zoomBy(ZOOM_STEP)}
              disabled={zoom >= ZOOM_MAX}
              aria-label="Agrandir"
              className="h-7 w-7 rounded-full text-base leading-none text-paper-200
                         transition-colors hover:bg-ink-700 disabled:opacity-40"
            >
              +
            </button>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <Button size="sm" onClick={() => go(-1)} disabled={page <= 1}>
          ← Page
        </Button>

        <label className="flex items-center gap-2 text-xs text-paper-600">
          <input
            type="number"
            value={page}
            min={1}
            max={total || undefined}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (value >= 1 && (!total || value <= total)) setPage(value);
            }}
            className="h-8 w-16 rounded border border-ink-600 bg-ink-850 px-2 text-center
                       text-sm text-paper-50 focus:border-patina-600 focus:outline-none"
            aria-label="Numéro de page"
          />
          {total > 0 && <span>/ {total}</span>}
        </label>

        {onSelectText && (
          <Button
            size="sm"
            onClick={() => {
              const selection = window.getSelection()?.toString().trim();
              onSelectText(selection || pageText.slice(0, 4000), page);
            }}
            title="Envoyer le passage sélectionné, ou la page entière, au tuteur"
          >
            Expliquer
          </Button>
        )}

        <Button size="sm" onClick={() => go(1)} disabled={total > 0 && page >= total}>
          Page →
        </Button>
      </div>
    </div>
  );
}
