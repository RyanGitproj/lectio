import { notFound } from 'next/navigation';
import { getReadingSession } from '@/core/services/reading.service';
import { asBookId } from '@/core/domain/ids';
import { NotFoundError } from '@/core/domain/errors';
import { isTutorEnabled } from '@/lib/env';
import { ReaderScreen } from '@/components/reading/reader-screen';

/**
 * L'écran de séance. Server Component : il compose la session complète
 * (livre, unité, modèle, notes, URL signée du PDF) et ne délègue au client
 * que ce qui a besoin d'état : l'écran de lecture lui-même.
 *
 * Rien n'est rendu autour du lecteur. Le retour au livre, le titre de l'unité
 * et la navigation entre unités vivent dans la barre escamotable, pour que la
 * page occupe tout l'écran.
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

  return <ReaderScreen session={session} tutorEnabled={isTutorEnabled} />;
}
