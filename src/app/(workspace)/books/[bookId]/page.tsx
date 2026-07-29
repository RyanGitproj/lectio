import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getBookView } from '@/core/services/book.service';
import { asBookId } from '@/core/domain/ids';
import { formatDuration } from '@/core/domain/progress';
import { NotFoundError } from '@/core/domain/errors';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Button } from '@/components/ui/button';
import { UnitList } from '@/components/book/unit-list';
import { PdfUploader } from '@/components/book/pdf-uploader';

export default async function BookPage({
  params,
}: {
  params: Promise<{ bookId: string }>;
}) {
  const { bookId } = await params;

  let view;
  try {
    view = await getBookView(asBookId(bookId));
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { book, units, template, resumeAt } = view;
  const remaining = formatDuration(book.progress.minutesLeft);

  return (
    <>
      <PageHeader
        backTo={{ href: '/', label: 'Bibliothèque' }}
        eyebrow={book.author ?? undefined}
        title={book.title}
        subtitle={
          <>
            {book.progress.unitsDone} / {book.progress.unitsTotal} · {template?.name ?? 'sans modèle'}
            {remaining && <> · {remaining} restantes</>}
          </>
        }
        actions={
          <>
            <Link href={`/books/${book.id}/review`}>
              <Button size="sm">Révision</Button>
            </Link>
            {resumeAt !== null && (
              <Link href={`/books/${book.id}/read/${resumeAt}`}>
                <Button size="sm" variant="primary">
                  Reprendre
                </Button>
              </Link>
            )}
          </>
        }
      />

      <ProgressBar
        done={book.progress.unitsDone}
        total={book.progress.unitsTotal}
        className="mb-8"
      />

      {!book.pdfPath && <PdfUploader bookId={book.id} className="mb-8" />}

      <UnitList bookId={book.id} unitLabel={book.unitLabel} units={units} />
    </>
  );
}
