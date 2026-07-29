import { notFound } from 'next/navigation';
import { getReview } from '@/core/services/review.service';
import { asBookId } from '@/core/domain/ids';
import { NotFoundError } from '@/core/domain/errors';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ReviewList } from '@/components/review/review-list';

/**
 * Le livre ramené à ce que l'utilisateur en a écrit.
 * C'est l'écran qui justifie tout le reste de l'application.
 */
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ bookId: string }>;
}) {
  const { bookId } = await params;

  let review;
  try {
    review = await getReview(asBookId(bookId));
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { book, lines } = review;

  return (
    <>
      <PageHeader
        backTo={{ href: `/books/${book.id}`, label: book.title }}
        eyebrow="Révision"
        title={book.title}
        subtitle={
          lines.length > 0
            ? `${lines.length} ${lines.length > 1 ? 'entrées' : 'entrée'} · vos mots uniquement`
            : undefined
        }
      />

      {lines.length === 0 ? (
        <EmptyState
          title="Rien à réviser pour l'instant"
          description="Cette page rassemble le champ de synthèse de chaque unité terminée. Terminez une première unité pour la voir apparaître."
        />
      ) : (
        <ReviewList lines={lines} unitLabel={book.unitLabel} />
      )}
    </>
  );
}
