'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/utils/cn';
import { unitName } from '@/core/domain/unit';
import type { HoldReason } from '@/lib/hooks/use-auto-hide';
import type { UnitStatus } from '@/core/domain/unit';

/**
 * Les commandes de lecture, présentationnelles.
 *
 * Deux règles structurent tout ce fichier :
 * - les barres sont en `absolute`, jamais dans le flux. Les afficher ne change
 *   pas la taille de la scène, donc ne relance aucun rendu du PDF ;
 * - masquées, elles sont `inert` : sans cela on tabulerait dans des boutons
 *   invisibles. Le chemin clavier passe par le bouton d'amorce de ReaderScreen.
 */

type Hold = (reason: HoldReason, active: boolean) => void;

function Bar({
  visible,
  side,
  onHold,
  children,
}: {
  visible: boolean;
  side: 'top' | 'bottom';
  onHold: Hold;
  children: React.ReactNode;
}) {
  return (
    <div
      data-reader-chrome
      inert={!visible}
      onFocus={() => onHold('focus', true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onHold('focus', false);
      }}
      // Le test du type de pointeur évite un verrou orphelin : après un tap,
      // aucun pointerleave n'est garanti en tactile.
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHold('hover', true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onHold('hover', false)}
      className={cn(
        'absolute inset-x-0 flex items-center gap-1 border-ink-800 bg-ink-900/85 px-2',
        'backdrop-blur transition-opacity',
        // Le panneau de fiche est en z-40 et recouvre l'écran sous lg. La barre
        // haute passe au-dessus, sinon le bouton qui referme la fiche serait
        // inatteignable ; la barre basse passe dessous, sinon elle masquerait
        // le bouton « Marquer comme terminé » du formulaire. Cet ordre suffit,
        // sans media query ni classe conditionnelle.
        side === 'top'
          ? 'top-0 z-50 border-b pt-[env(safe-area-inset-top)]'
          : 'bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)]',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      {children}
    </div>
  );
}

function Icon({ path, label }: { path: string; label?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label === undefined}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
    >
      <path d={path} />
    </svg>
  );
}

const CHEVRON_LEFT = 'M15 18l-6-6 6-6';
const CHEVRON_RIGHT = 'M9 18l6-6-6-6';
const EXPAND = 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3m13 5h3a2 2 0 0 0 2-2v-3';
const SHRINK = 'M8 3v3a2 2 0 0 1-2 2H3m13-5v3a2 2 0 0 0 2 2h3M8 21v-3a2 2 0 0 0-2-2H3m13 5v-3a2 2 0 0 1 2-2h3';
const NOTE = 'M4 4h16v16H4zM15 4v16';
const HELP = 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01';

export function ReaderTopBar({
  visible,
  onHold,
  bookId,
  bookTitle,
  unitLabel,
  unitNumber,
  unitTitle,
  unitStatus,
  neighbours,
  panelOpen,
  onTogglePanel,
  fullscreen,
}: {
  visible: boolean;
  onHold: Hold;
  bookId: string;
  bookTitle: string;
  unitLabel: string;
  unitNumber: number;
  unitTitle: string | null;
  unitStatus: UnitStatus;
  neighbours: { previous: number | null; next: number | null };
  panelOpen: boolean;
  onTogglePanel: () => void;
  fullscreen: { supported: boolean; active: boolean; toggle: () => void };
}) {
  const title = unitTitle ?? unitName(unitLabel, unitNumber);

  return (
    <Bar visible={visible} side="top" onHold={onHold}>
      <Link
        href={`/books/${bookId}`}
        aria-label={`Revenir à ${bookTitle}`}
        className="inline-flex h-10 shrink-0 items-center gap-1 rounded-md px-2 text-[13px]
                   text-paper-400 transition-colors hover:text-paper-50 lg:h-8"
      >
        <Icon path={CHEVRON_LEFT} />
        <span className="hidden max-w-40 truncate sm:inline">{bookTitle}</span>
      </Link>

      <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
        <span className="truncate text-[13px] text-paper-200">{title}</span>
        <span className="hidden sm:inline">
          <StatusBadge status={unitStatus} />
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <UnitLink
          bookId={bookId}
          number={neighbours.previous}
          label={`${unitLabel} précédent`}
          icon={CHEVRON_LEFT}
        />
        <UnitLink
          bookId={bookId}
          number={neighbours.next}
          label={`${unitLabel} suivant`}
          icon={CHEVRON_RIGHT}
        />
        <Button
          size="icon"
          onClick={onTogglePanel}
          aria-pressed={panelOpen}
          aria-label={panelOpen ? 'Masquer la fiche' : 'Ouvrir la fiche'}
          title={panelOpen ? 'Masquer la fiche' : 'Ouvrir la fiche'}
        >
          <Icon path={NOTE} />
        </Button>
        {fullscreen.supported && (
          <Button
            size="icon"
            onClick={fullscreen.toggle}
            aria-pressed={fullscreen.active}
            aria-label={fullscreen.active ? 'Quitter le plein écran' : 'Plein écran'}
            title={fullscreen.active ? 'Quitter le plein écran' : 'Plein écran'}
          >
            <Icon path={fullscreen.active ? SHRINK : EXPAND} />
          </Button>
        )}
      </div>
    </Bar>
  );
}

function UnitLink({
  bookId,
  number,
  label,
  icon,
}: {
  bookId: string;
  number: number | null;
  label: string;
  icon: string;
}) {
  if (number === null) {
    // Place tenue plutôt que disparition : la barre ne doit pas se réorganiser
    // à la première et à la dernière unité.
    return <span className="inline-block h-10 w-10 lg:h-8 lg:w-8" aria-hidden />;
  }
  return (
    <Link
      href={`/books/${bookId}/read/${number}`}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-ink-600
                 text-paper-200 transition-colors hover:border-paper-600 hover:text-paper-50
                 lg:h-8 lg:w-8"
    >
      <Icon path={icon} />
    </Link>
  );
}

export function ReaderBottomBar({
  visible,
  onHold,
  page,
  total,
  onTurn,
  onGoToPage,
  zoom,
  zoomMin,
  zoomMax,
  onZoom,
  onZoomReset,
  onExplain,
}: {
  visible: boolean;
  onHold: Hold;
  page: number;
  total: number;
  onTurn: (delta: -1 | 1) => void;
  onGoToPage: (page: number) => void;
  zoom: number;
  zoomMin: number;
  zoomMax: number;
  onZoom: (delta: number) => void;
  onZoomReset: () => void;
  onExplain: (() => void) | null;
}) {
  return (
    <Bar visible={visible} side="bottom" onHold={onHold}>
      <Button
        size="icon"
        onClick={() => onTurn(-1)}
        disabled={page <= 1}
        aria-label="Page précédente"
        title="Page précédente"
      >
        <Icon path={CHEVRON_LEFT} />
      </Button>

      <PageJump page={page} total={total} onGoToPage={onGoToPage} onHold={onHold} />

      <Button
        size="icon"
        onClick={() => onTurn(1)}
        disabled={total > 0 && page >= total}
        aria-label="Page suivante"
        title="Page suivante"
      >
        <Icon path={CHEVRON_RIGHT} />
      </Button>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <Button
          size="icon"
          onClick={() => onZoom(-1)}
          disabled={zoom <= zoomMin}
          aria-label="Réduire"
          title="Réduire"
        >
          <span aria-hidden>&minus;</span>
        </Button>
        <button
          onClick={onZoomReset}
          title="Revenir à la page entière"
          className="min-w-12 rounded-md px-1 text-center text-[11px] tabular-nums text-paper-400
                     transition-colors hover:text-paper-50"
        >
          {Math.round(zoom * 100)} %
        </button>
        <Button
          size="icon"
          onClick={() => onZoom(1)}
          disabled={zoom >= zoomMax}
          aria-label="Agrandir"
          title="Agrandir"
        >
          <span aria-hidden>+</span>
        </Button>

        {/*
          Sous 640 px, sept commandes ne tiennent pas sur une ligne : l'intitulé
          cède la place à l'icône. La bascule est portée par des <span> et non
          par le bouton lui-même : cn() ne fusionne pas les classes Tailwind, un
          `hidden` posé sur un Button serait écrasé par son `inline-flex` de base.
        */}
        {onExplain && (
          <>
            <span className="sm:hidden">
              <Button
                size="icon"
                onClick={onExplain}
                aria-label="Expliquer cette page"
                title="Expliquer cette page"
              >
                <Icon path={HELP} />
              </Button>
            </span>
            <span className="ml-1 hidden sm:block">
              <Button size="sm" onClick={onExplain} className="h-10 lg:h-8">
                Expliquer
              </Button>
            </span>
          </>
        )}
      </div>
    </Bar>
  );
}

/**
 * Le numéro de page : un bouton au repos, un champ pendant l'édition.
 * `type="text" inputMode="numeric"` plutôt que `type="number"` : la molette
 * au-dessus d'un champ numérique en modifie la valeur, ce qui dans un lecteur
 * où l'on fait défiler serait un aller simple vers une page au hasard.
 */
function PageJump({
  page,
  total,
  onGoToPage,
  onHold,
}: {
  page: number;
  total: number;
  onGoToPage: (page: number) => void;
  onHold: Hold;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const open = () => {
    setDraft(String(page));
    setEditing(true);
    onHold('menu', true);
    requestAnimationFrame(() => input.current?.select());
  };

  const close = () => {
    setEditing(false);
    onHold('menu', false);
  };

  const commit = () => {
    const value = Number(draft);
    if (Number.isInteger(value) && value >= 1 && (total === 0 || value <= total)) {
      onGoToPage(value);
    }
    close();
  };

  if (!editing) {
    return (
      <button
        onClick={open}
        aria-label={`Page ${page}${total > 0 ? ` sur ${total}` : ''}, changer de page`}
        className="h-10 min-w-20 rounded-md px-2 text-[13px] tabular-nums text-paper-200
                   transition-colors hover:text-paper-50 lg:h-8"
      >
        <span aria-live="polite">
          {page}
          {total > 0 && <span className="text-paper-600"> / {total}</span>}
        </span>
      </button>
    );
  }

  return (
    <input
      ref={input}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={draft}
      autoFocus
      aria-label="Numéro de page"
      onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
        if (event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}
      className="h-10 w-20 rounded-md border border-ink-600 bg-ink-850 px-2 text-center text-sm
                 tabular-nums text-paper-50 focus:border-patina-600 focus:outline-none lg:h-8"
    />
  );
}
