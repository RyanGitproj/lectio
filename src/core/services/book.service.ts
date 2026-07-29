import 'server-only';
import * as booksRepo from '@/data/repositories/books.repo';
import * as unitsRepo from '@/data/repositories/units.repo';
import * as templatesRepo from '@/data/repositories/templates.repo';
import * as storageRepo from '@/data/repositories/storage.repo';
import { ValidationError } from '@/core/domain/errors';
import { nextUnitNumber } from '@/core/domain/progress';
import { currentUser } from './session';
import type { BookId, TemplateId } from '@/core/domain/ids';
import type { BookWithProgress } from '@/core/domain/book';
import type { NoteTemplate } from '@/core/domain/template';
import type { Unit } from '@/core/domain/unit';

export interface BookView {
  readonly book: BookWithProgress;
  readonly units: readonly Unit[];
  readonly template: NoteTemplate | null;
  readonly resumeAt: number | null;
}

export async function getBookView(bookId: BookId): Promise<BookView> {
  const book = await booksRepo.findById(bookId);
  const [units, template] = await Promise.all([
    unitsRepo.listByBook(bookId),
    book.templateId ? templatesRepo.findById(book.templateId) : Promise.resolve(null),
  ]);

  return { book, units, template, resumeAt: nextUnitNumber(units) };
}

export interface CreateBookCommand {
  title: string;
  author: string | null;
  templateId: TemplateId | null;
  unitLabel: string;
  totalUnits: number;
  minutesPerUnit: number;
}

export async function createBook(command: CreateBookCommand): Promise<BookId> {
  const userId = await currentUser();

  if (command.totalUnits < 1) {
    throw new ValidationError('Indiquez au moins une unité.', {
      totalUnits: 'Un livre a au moins un chapitre.',
    });
  }

  const book = await booksRepo.create({ userId, ...command });
  return book.id;
}

/**
 * Envoi du PDF en deux temps : le serveur signe une autorisation, le
 * navigateur téléverse directement dans le bucket, puis le serveur vérifie
 * et enregistre. Le fichier est stocké sous {userId}/{bookId}.pdf : un envoi
 * remplace le précédent.
 */
export async function createPdfUploadTicket(bookId: BookId): Promise<storageRepo.UploadTicket> {
  const userId = await currentUser();
  await booksRepo.findById(bookId); // 404 si le livre n'appartient pas à l'utilisateur
  return storageRepo.createUploadTicket(storageRepo.pdfPath(userId, bookId));
}

export async function confirmPdfUpload(bookId: BookId, pageCount: number | null): Promise<void> {
  const userId = await currentUser();
  const path = storageRepo.pdfPath(userId, bookId);

  if (!(await storageRepo.exists(path))) {
    throw new ValidationError("Le fichier n'a pas été reçu. Relancez l'envoi.");
  }
  await booksRepo.update(bookId, { pdfPath: path, pdfPageCount: pageCount });
}

export async function getPdfUrl(book: BookWithProgress): Promise<string | null> {
  if (!book.pdfPath) return null;
  return storageRepo.createSignedUrl(book.pdfPath);
}

export async function deleteBook(bookId: BookId): Promise<void> {
  const book = await booksRepo.findById(bookId);
  if (book.pdfPath) await storageRepo.remove(book.pdfPath);
  await booksRepo.remove(bookId);
}
