import Link from 'next/link';
import type { Metadata } from 'next';
import { getLibrary } from '@/core/services/library.service';
import { formatDuration } from '@/core/domain/progress';
import { BookCard } from '@/components/library/book-card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = { title: 'Bibliothèque · Lectio' };

export default async function LibraryPage() {
  const { entries, summary } = await getLibrary();
  const remaining = formatDuration(summary.minutesLeft);

  return (
    <>
      <PageHeader
        title="Bibliothèque"
        subtitle={
          entries.length > 0 ? (
            <>
              {summary.unitsDone} sur {summary.unitsTotal} unités
              {remaining && <> · {remaining} de lecture restantes</>}
            </>
          ) : undefined
        }
        actions={
          entries.length > 0 ? (
            <Link href="/books/new">
              <Button size="sm">Ajouter un livre</Button>
            </Link>
          ) : undefined
        }
      />

      {entries.length === 0 ? (
        <EmptyState
          title="Votre bibliothèque est vide"
          description="Ajoutez un livre, choisissez le modèle de fiche qui correspond à sa structure, et commencez à lire."
          action={
            <Link href="/books/new">
              <Button variant="primary">Ajouter un livre</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {entries.map(({ book, resumeAt }) => (
            <BookCard key={book.id} book={book} resumeAt={resumeAt} />
          ))}
        </div>
      )}
    </>
  );
}
