'use client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ReaderBottomBar, ReaderTopBar } from './reader-chrome';
import { ReaderPanel, type PanelSection } from './reader-panel';
import { useAutoHide } from '@/lib/hooks/use-auto-hide';
import { useFullscreen } from '@/lib/hooks/use-fullscreen';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { useReadingPosition } from '@/lib/hooks/use-reading-position';
import { useSwipe } from '@/lib/hooks/use-swipe';
import { Button } from '@/components/ui/button';
import type { ViewerStatus } from './pdf-viewer';
import type { ReadingSession } from '@/core/services/reading.service';

/**
 * Import différé du lecteur : pdf.js n'entre dans le bundle que si un PDF
 * existe, et jamais au rendu serveur (canvas indisponible côté Node).
 */
const PdfViewer = dynamic(() => import('./pdf-viewer').then((m) => m.PdfViewer), {
  ssr: false,
});

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

/** Recouvrement de 10 % : la ligne de raccord ne doit pas se perdre. */
const SCROLL_PAGE_RATIO = 0.9;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [role="tablist"]') !== null;
}

/**
 * L'écran de lecture, en plein écran.
 *
 * Un seul arbre, quelle que soit la largeur : la mise en page passe par des
 * classes. Basculer entre deux arbres selon un media query démontait le
 * lecteur et la fiche à chaque rotation d'écran, ce qui perdait la page
 * courante et la frappe en cours.
 */
export function ReaderScreen({
  session,
  tutorEnabled,
}: {
  session: ReadingSession;
  tutorEnabled: boolean;
}) {
  const { book, unit, pdfUrl, initialPage, neighbours } = session;
  const router = useRouter();

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [page, setPage] = useState(initialPage);
  const [total, setTotal] = useState(book.pdfPageCount ?? 0);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<ViewerStatus>('loading');
  const [pageText, setPageText] = useState<{ page: number; text: string } | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [panelOpen, setPanelOpen] = useState(false);
  const [section, setSection] = useState<PanelSection>('fiche');
  const [excerpt, setExcerpt] = useState<{ text: string; page: number } | null>(null);

  // Déstructuré : les objets retournés changent d'identité à chaque rendu,
  // les garder entiers en dépendance d'effet relancerait le réveil en boucle
  // et les barres ne s'effaceraient jamais.
  const { visible: chromeVisible, wake, toggle: toggleChrome, setHold } = useAutoHide();
  const fullscreen = useFullscreen(rootRef);
  const { toggle: toggleFullscreen } = fullscreen;
  useReadingPosition(book.id, page);

  // Uniquement pour décider d'un comportement, jamais d'une structure : le
  // lecteur, la fiche et le tuteur restent montés quelle que soit la largeur.
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  // Sous lg, la fiche recouvre tout l'écran : les commandes de pagination n'y
  // servent à rien et recouvraient le bouton « Marquer comme terminé ».
  const showBottomBar = pdfUrl !== null && status === 'ready' && (isDesktop || !panelOpen);

  const turn = useCallback(
    (delta: -1 | 1) => {
      setPage((current) => {
        const next = current + delta;
        if (next < 1) return current;
        if (total > 0 && next > total) return current;
        return next;
      });
    },
    [total],
  );

  const zoomBy = useCallback((steps: number) => {
    setZoom((current) => {
      const next = Math.round((current + steps * ZOOM_STEP) * 100) / 100;
      return Math.min(Math.max(next, ZOOM_MIN), ZOOM_MAX);
    });
  }, []);

  // Le changement de page ou de zoom réaffiche brièvement les commandes :
  // c'est la confirmation visuelle du glissement.
  useEffect(() => {
    wake();
  }, [page, zoom, wake]);

  useEffect(() => {
    setHold('loading', status === 'loading');
  }, [setHold, status]);

  useEffect(() => {
    setHold('panel', panelOpen);
  }, [setHold, panelOpen]);

  const explain = useCallback(() => {
    if (!pageText || pageText.page !== page) return;
    setExcerpt({ text: pageText.text.slice(0, 4000), page });
    setSection('tuteur');
    setPanelOpen(true);
  }, [page, pageText]);

  const retry = useCallback(() => {
    // router.refresh() régénère l'URL signée ; le nonce force le rechargement
    // du document, dont l'identité est autrement stable.
    router.refresh();
    setReloadNonce((n) => n + 1);
    setStatus('loading');
  }, [router]);

  // ── Gestes ────────────────────────────────────────────────────────────────
  const setDrag = useCallback((offset: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.style.transition = offset === 0 ? 'transform 180ms' : 'none';
    canvas.style.transform = offset === 0 ? '' : `translate3d(${offset}px, 0, 0)`;
    canvas.style.willChange = offset === 0 ? '' : 'transform';
  }, []);

  useSwipe(
    scrollRef,
    {
      onTurn: turn,
      onTap: toggleChrome,
      // Vérité terrain plutôt que « zoom === 1 » : une page haute et étroite
      // peut rester plus étroite que le conteneur au-delà de 100 %.
      canTurn: () => {
        const element = scrollRef.current;
        return element ? element.scrollWidth - element.clientWidth <= 1 : false;
      },
      isBlocked: (delta) => (delta === -1 ? page <= 1 : total > 0 && page >= total),
      onDrag: setDrag,
    },
    status === 'ready',
  );

  // ── Clavier ───────────────────────────────────────────────────────────────
  const stateRef = useRef({ page, total, panelOpen, visible: chromeVisible });
  stateRef.current = { page, total, panelOpen, visible: chromeVisible };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      const scroller = scrollRef.current;
      const state = stateRef.current;

      const scrollOrTurn = (delta: -1 | 1) => {
        if (scroller && scroller.scrollHeight - scroller.clientHeight > 1) {
          const atEnd =
            delta === 1
              ? scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 2
              : scroller.scrollTop <= 2;
          if (!atEnd) {
            scroller.scrollBy({ top: delta * scroller.clientHeight * SCROLL_PAGE_RATIO });
            return;
          }
        }
        turn(delta);
      };

      switch (event.key) {
        case 'Escape':
          // Le navigateur sort seul du plein écran natif : ne rien ajouter.
          if (document.fullscreenElement) return;
          event.preventDefault();
          if (state.panelOpen) setPanelOpen(false);
          else if (!state.visible) wake();
          else router.push(`/books/${book.id}`);
          return;
        case 'ArrowRight':
          event.preventDefault();
          turn(1);
          break;
        case 'ArrowLeft':
          event.preventDefault();
          turn(-1);
          break;
        case ' ':
        case 'PageDown':
        case 'ArrowDown':
          event.preventDefault();
          scrollOrTurn(event.shiftKey ? -1 : 1);
          break;
        case 'PageUp':
        case 'ArrowUp':
          event.preventDefault();
          scrollOrTurn(-1);
          break;
        case 'Home':
          event.preventDefault();
          setPage(1);
          break;
        case 'End':
          event.preventDefault();
          if (state.total > 0) setPage(state.total);
          break;
        case '+':
        case '=':
          zoomBy(1);
          break;
        case '-':
          zoomBy(-1);
          break;
        case '0':
          setZoom(1);
          break;
        case 'f':
          toggleFullscreen();
          break;
        default:
          return;
      }
      wake();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book.id, router, toggleFullscreen, turn, wake, zoomBy]);

  const showChrome = chromeVisible;

  return (
    <div
      ref={rootRef}
      className="relative flex h-full w-full overflow-hidden bg-ink-950"
      onPointerMove={(event) => {
        // Souris seulement : un pointermove tactile est un défilement ou un
        // glissement, révéler les barres au milieu serait parasite.
        if (event.pointerType === 'mouse') wake();
      }}
    >
      {/* Seul chemin d'accès au clavier et au lecteur d'écran quand les barres
          sont masquées, puisqu'elles sont alors inertes. */}
      <button
        onClick={() => wake()}
        className="sr-only z-50 focus:not-sr-only focus:absolute focus:left-2 focus:top-2
                   focus:rounded-md focus:bg-ink-800 focus:px-3 focus:py-2 focus:text-sm
                   focus:text-paper-50"
      >
        Afficher les commandes de lecture
      </button>

      <div className="relative min-w-0 flex-1">
        {pdfUrl ? (
          <>
            <div
              ref={scrollRef}
              className="reader-scroll scroll-thin absolute inset-0 flex overflow-auto p-2"
            >
              <PdfViewer
                url={pdfUrl}
                documentKey={`${book.pdfPath ?? 'sans-pdf'}#${reloadNonce}`}
                page={page}
                zoom={zoom}
                scrollRef={scrollRef}
                canvasRef={canvasRef}
                onDocumentLoad={setTotal}
                onPageText={setPageText}
                onStatusChange={setStatus}
              />
            </div>

            {status === 'loading' && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-paper-600">
                Ouverture du livre…
              </p>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="text-sm text-paper-400">
                  Le PDF n&apos;a pas pu être affiché. Le lien de téléchargement expire au bout
                  d&apos;une heure de lecture.
                </p>
                <Button variant="primary" onClick={retry}>
                  Recharger
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-6">
            <p className="rounded-card border border-dashed border-ink-600 p-6 text-center text-sm text-paper-400">
              Aucun PDF associé à ce livre. Ajoutez-en un depuis la page du livre.
            </p>
          </div>
        )}

        <ReaderTopBar
          visible={showChrome}
          onHold={setHold}
          bookId={book.id}
          bookTitle={book.title}
          unitLabel={book.unitLabel}
          unitNumber={unit.number}
          unitTitle={unit.title}
          unitStatus={unit.status}
          neighbours={neighbours}
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelOpen((open) => !open)}
          fullscreen={fullscreen}
        />

        {showBottomBar && (
          <ReaderBottomBar
            visible={showChrome}
            onHold={setHold}
            page={page}
            total={total}
            onTurn={turn}
            onGoToPage={setPage}
            zoom={zoom}
            zoomMin={ZOOM_MIN}
            zoomMax={ZOOM_MAX}
            onZoom={zoomBy}
            onZoomReset={() => setZoom(1)}
            onExplain={tutorEnabled ? explain : null}
          />
        )}
      </div>

      <ReaderPanel
        session={session}
        open={panelOpen}
        section={section}
        onSectionChange={setSection}
        onClose={() => setPanelOpen(false)}
        tutorEnabled={tutorEnabled}
        excerpt={excerpt}
      />
    </div>
  );
}
