'use client';
import { NoteForm } from './note-form';
import { TutorPanel } from './tutor-panel';
import { cn } from '@/lib/utils/cn';
import type { ReadingSession } from '@/core/services/reading.service';

/**
 * Fiche et tuteur.
 *
 * Toujours montés, jamais démontés : le champ de note est non contrôlé, sa
 * saisie vit dans le DOM, et la réponse du tuteur n'existe qu'en mémoire tant
 * que le serveur n'a pas revalidé. Un démontage les perdrait.
 *
 * La bascule passe par des classes et non par l'attribut `hidden` : Tailwind
 * lui applique `display: none !important`, donc une variante `lg:` ne pourrait
 * pas le contredire.
 *
 * Sous lg, le panneau recouvre la scène ; au-dessus, il la pousse. Recouvrir
 * sur grand écran masquerait justement le passage sur lequel on prend des notes.
 */

export type PanelSection = 'fiche' | 'tuteur';

export function ReaderPanel({
  session,
  open,
  section,
  onSectionChange,
  tutorEnabled,
  excerpt,
}: {
  session: ReadingSession;
  open: boolean;
  section: PanelSection;
  onSectionChange: (section: PanelSection) => void;
  tutorEnabled: boolean;
  excerpt: { text: string; page: number } | null;
}) {
  const { book, unit, template, notes, explanations } = session;

  return (
    <aside
      aria-label="Fiche de lecture"
      className={cn(
        'absolute inset-0 z-40 flex-col overflow-y-auto bg-ink-900 px-4 pb-4',
        'pt-[calc(env(safe-area-inset-top)+3rem)] lg:pt-4',
        'lg:static lg:z-auto lg:w-[26rem] lg:shrink-0 lg:border-l lg:border-ink-800',
        open ? 'flex' : 'hidden',
      )}
    >
      {tutorEnabled && (
        <div role="tablist" className="mb-4 flex shrink-0 border-b border-ink-700 lg:hidden">
          {(['fiche', 'tuteur'] as const).map((value) => (
            <button
              key={value}
              role="tab"
              id={`onglet-${value}`}
              aria-selected={section === value}
              aria-controls={`panneau-${value}`}
              onClick={() => onSectionChange(value)}
              className={cn(
                'flex-1 border-b-2 px-3 py-2 text-sm transition-colors',
                section === value
                  ? 'border-patina-500 text-paper-50'
                  : 'border-transparent text-paper-600',
              )}
            >
              {value === 'fiche' ? 'Fiche' : 'Tuteur'}
            </button>
          ))}
        </div>
      )}

      {/* lg:block l'emporte sur hidden : les deux sections coexistent sur
          grand écran, elles s'excluent en dessous. */}
      <section
        id="panneau-fiche"
        role="tabpanel"
        aria-labelledby="onglet-fiche"
        tabIndex={0}
        className={cn('lg:block', section === 'fiche' || !tutorEnabled ? 'block' : 'hidden')}
      >
        <NoteForm bookId={book.id} unit={unit} template={template} notes={notes} />
      </section>

      {tutorEnabled && (
        <section
          id="panneau-tuteur"
          role="tabpanel"
          aria-labelledby="onglet-tuteur"
          tabIndex={0}
          className={cn(
            'lg:mt-8 lg:block lg:border-t lg:border-ink-800 lg:pt-6',
            section === 'tuteur' ? 'block' : 'hidden',
          )}
        >
          <h2 className="mb-3 hidden text-[11px] uppercase tracking-[0.14em] text-paper-600 lg:block">
            Tuteur
          </h2>
          <TutorPanel
            bookId={book.id}
            unitId={unit.id}
            unitNumber={unit.number}
            excerpt={excerpt?.text ?? null}
            page={excerpt?.page ?? null}
            history={explanations}
          />
        </section>
      )}
    </aside>
  );
}
