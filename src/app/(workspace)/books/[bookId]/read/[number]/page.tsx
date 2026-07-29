import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getReadingSession } from '@/core/services/reading.service';
import { asBookId } from '@/core/domain/ids';
import { NotFoundError } from '@/core/domain/errors';
import { isTutorEnabled } from '@/lib/env';
import { unitName } from '@/core/domain/unit';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { ReadingWorkspace } from '@/components/reading/reading-workspace';

/**
 * L'écran de séance. Server Component : il compose la session complète
 * (livre, unité, modèle, notes, URL signée du PDF) et ne délègue au client
 * que ce qui a besoin d'état : l'espace de travail lui-même.
 */
export default async function ReadingPage({
  params,
}: {
  params: Promise<{ bookId: string; number: string }>;
}) {
  const { bookId, number } = await params;
  const unitNumber = Number(number);

  if (!Number.isInteger(unitNumber) || unitNumber < 1) notFound();

  let session;
  try {
    session = await getReadingSession(asBookId(bookId), unitNumber);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { book, unit, neighbours } = session;

  return (
    <>
      <PageHeader
        backTo={{ href: `/books/${book.id}`, label: book.title }}
        eyebrow={book.author ?? undefined}
        title={unit.title ?? unitName(book.unitLabel, unit.number)}
        subtitle={
          unit.title ? (
            <span className="capitalize">{unitName(book.unitLabel, unit.number)}</span>
          ) : undefined
        }
        actions={<StatusBadge status={unit.status} />}
      />

      <ReadingWorkspace session={session} tutorEnabled={isTutorEnabled} />

      <nav className="mt-10 flex items-center justify-between border-t border-ink-800 pt-4 text-sm">
        {neighbours.previous ? (
          <Link
            href={`/books/${book.id}/read/${neighbours.previous}`}
            className="text-paper-400 transition-colors hover:text-paper-50"
          >
            ← {unitName(book.unitLabel, neighbours.previous)}
          </Link>
        ) : (
          <span />
        )}

        {neighbours.next ? (
          <Link
            href={`/books/${book.id}/read/${neighbours.next}`}
            className="text-paper-400 transition-colors hover:text-paper-50"
          >
            {unitName(book.unitLabel, neighbours.next)} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </>
  );
}
