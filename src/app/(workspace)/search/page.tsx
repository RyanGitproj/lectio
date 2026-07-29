import Link from 'next/link';
import type { Metadata } from 'next';
import { searchNotes } from '@/core/services/search.service';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchInput } from './search-input';

export const metadata: Metadata = { title: 'Recherche · Lectio' };

/**
 * Recherche transversale. L'état vit dans l'URL : un résultat se partage,
 * se met en favori, et le bouton retour du navigateur fonctionne.
 */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const { hits, groupedByBook } = await searchNotes(q);

  return (
    <>
      <PageHeader
        title="Recherche"
        subtitle="Dans toutes vos notes, tous livres confondus."
      />

      <SearchInput initialQuery={q} />

      <div className="mt-8">
        {q.trim().length < 2 ? (
          <p className="text-sm text-paper-600">
            Cherchez un thème (« rareté », « réciprocité », « patience ») pour voir
            comment vos différents auteurs le traitent.
          </p>
        ) : hits.length === 0 ? (
          <EmptyState
            title="Aucune note ne correspond"
            description={`Rien pour « ${q} ». Essayez un mot plus général, ou une autre formulation.`}
          />
        ) : (
          <div className="flex flex-col gap-8">
            {[...groupedByBook.entries()].map(([bookTitle, bookHits]) => (
              <section key={bookTitle}>
                <h2 className="mb-3 font-serif text-lg text-paper-50">{bookTitle}</h2>
                <ul className="flex flex-col divide-y divide-ink-800 border-y border-ink-800">
                  {bookHits.map((hit) => (
                    <li key={`${hit.unitId}-${hit.fieldKey}`}>
                      <Link
                        href={`/books/${hit.bookId}/read/${hit.unitNumber}`}
                        className="block py-3 transition-colors hover:bg-ink-850"
                      >
                        <p className="text-[11px] uppercase tracking-wider text-paper-600">
                          {hit.unitLabel} {hit.unitNumber}
                          {hit.unitTitle && ` · ${hit.unitTitle}`}
                        </p>
                        <p
                          className="mt-1 font-serif text-[15px] leading-relaxed text-paper-200
                                     [&_mark]:bg-transparent [&_mark]:text-patina-400"
                          // ts_headline produit uniquement des balises <mark>,
                          // sur du contenu écrit par l'utilisateur lui-même.
                          dangerouslySetInnerHTML={{ __html: hit.headline }}
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
