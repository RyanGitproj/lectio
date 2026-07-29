'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import * as bookService from '@/core/services/book.service';
import { asBookId, asTemplateId } from '@/core/domain/ids';
import { ValidationError } from '@/core/domain/errors';
import { action, failure, type ActionResult } from './result';

const createBookSchema = z.object({
  title: z.string().trim().min(1, 'Le titre est obligatoire.').max(300),
  author: z.string().trim().max(200).optional().transform((v) => v || null),
  templateId: z.string().uuid().optional().transform((v) => v || null),
  unitLabel: z.string().trim().min(1).max(40).default('chapitre'),
  totalUnits: z.coerce.number().int().min(1, 'Au moins une unité.').max(999),
  minutesPerUnit: z.coerce.number().int().min(1).max(240).default(15),
});

export async function createBook(_prev: unknown, formData: FormData): Promise<ActionResult<void>> {
  const parsed = createBookSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    const fields = Object.fromEntries(
      parsed.error.issues.map((i) => [String(i.path[0]), i.message]),
    );
    return failure(new ValidationError('Vérifiez le formulaire.', fields));
  }

  let bookId: string;
  try {
    bookId = await bookService.createBook({
      ...parsed.data,
      templateId: parsed.data.templateId ? asTemplateId(parsed.data.templateId) : null,
    });
  } catch (error) {
    return failure(error);
  }

  revalidatePath('/');
  // redirect() lève une exception de contrôle : hors du try/catch, sinon
  // elle serait interceptée et traitée comme une erreur.
  redirect(`/books/${bookId}`);
}

/**
 * L'envoi du PDF se fait directement du navigateur vers le bucket (le corps
 * des Server Actions est limité à 256 ko) : ces deux actions n'échangent que
 * l'autorisation signée puis la confirmation.
 */
export async function requestPdfUpload(
  bookId: string,
): Promise<ActionResult<{ bucket: string; path: string; token: string }>> {
  return action(async () => {
    const id = z.string().uuid().parse(bookId);
    return bookService.createPdfUploadTicket(asBookId(id));
  });
}

export async function confirmPdfUpload(
  bookId: string,
  pageCount: number | null,
): Promise<ActionResult<void>> {
  return action(async () => {
    const id = z.string().uuid().parse(bookId);
    const pages = z.number().int().min(1).max(9999).nullable().parse(pageCount);
    await bookService.confirmPdfUpload(asBookId(id), pages);
    revalidatePath(`/books/${id}`);
  });
}

export async function deleteBook(formData: FormData): Promise<void> {
  const bookId = z.string().uuid().safeParse(formData.get('bookId'));
  if (!bookId.success) return;

  await bookService.deleteBook(asBookId(bookId.data));
  revalidatePath('/');
  redirect('/');
}
