'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { useIsDesktop } from '@/lib/hooks/use-media-query';
import { NoteForm } from './note-form';
import { TutorPanel } from './tutor-panel';
import type { ReadingSession } from '@/core/services/reading.service';

/**
 * Import différé du lecteur : pdf.js ne part dans le bundle que si un PDF
 * existe, et jamais au rendu serveur (canvas indisponible côté Node).
 */
const PdfViewer = dynamic(() => import('./pdf-viewer').then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center text-sm text-paper-600">
      Chargement du lecteur…
    </div>
  ),
});

type Tab = 'lecture' | 'fiche' | 'tuteur';

/**
 * Un seul composant pour les deux formats.
 * Grand écran : trois zones visibles simultanément.
 * Petit écran : les mêmes zones en onglets (même code, même état).
 */
export function ReadingWorkspace({
  session,
  tutorEnabled,
}: {
  session: ReadingSession;
  tutorEnabled: boolean;
}) {
  const isDesktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>(session.pdfUrl ? 'lecture' : 'fiche');
  // Grand écran : la colonne fiche/tuteur peut s'effacer pour donner toute
  // la largeur à la lecture. Masquée en CSS, jamais démontée : une note en
  // cours de frappe survit au basculement.
  const [panelOpen, setPanelOpen] = useState(true);
  const [excerpt, setExcerpt] = useState<{ text: string; page: number } | null>(null);

  const { book, unit, template, notes, explanations, pdfUrl, initialPage } = session;

  const reader = pdfUrl && (
    <PdfViewer
      bookId={book.id}
      url={pdfUrl}
      initialPage={initialPage}
      pageCount={book.pdfPageCount}
      onSelectText={
        tutorEnabled
          ? (text, page) => {
              setExcerpt({ text, page });
              if (!isDesktop) setTab('tuteur');
            }
          : undefined
      }
    />
  );

  const form = (
    <NoteForm bookId={book.id} unit={unit} template={template} notes={notes} />
  );

  const tutor = tutorEnabled && (
    <TutorPanel
      bookId={book.id}
      unitId={unit.id}
      unitNumber={unit.number}
      excerpt={excerpt?.text ?? null}
      page={excerpt?.page ?? null}
      history={explanations}
    />
  );

  if (isDesktop) {
    return (
      <div className="relative">
        <button
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={panelOpen}
          title={panelOpen ? 'Donner toute la largeur à la lecture' : 'Réafficher la fiche'}
          className="absolute -top-9 right-0 flex h-7 items-center gap-1.5 rounded border
                     border-ink-600 px-2 text-[12px] text-paper-400 transition-colors
                     hover:border-ink-500 hover:text-paper-50"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <line x1="15" y1="4" x2="15" y2="20" />
          </svg>
          {panelOpen ? 'Masquer la fiche' : 'Afficher la fiche'}
        </button>

        <div
          className={cn(
            'grid gap-6',
            panelOpen && 'lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]',
          )}
        >
          <div className="lg:sticky lg:top-4 lg:h-[calc(100vh-5.5rem)]">
            {reader ?? <NoPdfNotice />}
          </div>
          {/* hidden serait annulé par display:flex : le wrapper porte le
              masquage, le conteneur interne garde sa mise en page. */}
          <div hidden={!panelOpen}>
            <div className="flex flex-col gap-8">
              {form}
              {tutor && (
                <section>
                  <h2 className="mb-3 text-[11px] uppercase tracking-[0.14em] text-paper-600">
                    Tuteur
                  </h2>
                  {tutor}
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<[Tab, string]> = [
    ...(pdfUrl ? ([['lecture', 'Lecture']] as Array<[Tab, string]>) : []),
    ['fiche', 'Fiche'],
    ...(tutorEnabled ? ([['tuteur', 'Tuteur']] as Array<[Tab, string]>) : []),
  ];

  return (
    <div>
      <div role="tablist" className="mb-4 flex border-b border-ink-700">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`flex-1 border-b-2 px-3 py-2 text-sm transition-colors ${
              tab === value
                ? 'border-patina-500 text-paper-50'
                : 'border-transparent text-paper-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Monté en permanence, masqué en CSS : basculer d'onglet ne doit pas
          perdre la page courante du PDF ni le contenu d'un champ en cours. */}
      <div hidden={tab !== 'lecture'} className="h-[calc(100dvh-15rem)] min-h-[22rem]">
        {reader ?? <NoPdfNotice />}
      </div>
      <div hidden={tab !== 'fiche'}>{form}</div>
      {tutor && <div hidden={tab !== 'tuteur'}>{tutor}</div>}
    </div>
  );
}

function NoPdfNotice() {
  return (
    <div className="rounded-card border border-dashed border-ink-600 p-6 text-center text-sm text-paper-400">
      Aucun PDF associé à ce livre. Ajoutez-en un depuis la page du livre.
    </div>
  );
}
