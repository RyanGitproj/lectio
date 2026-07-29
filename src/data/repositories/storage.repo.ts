import 'server-only';
import { createClient } from '../supabase/server';
import { DomainError } from '@/core/domain/errors';
import type { BookId, UserId } from '@/core/domain/ids';

const BUCKET = 'books';
/** Le PDF n'est jamais public : URL signée, courte, régénérée à chaque ouverture. */
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export const pdfPath = (userId: UserId, bookId: BookId) => `${userId}/${bookId}.pdf`;

export async function createSignedUrl(path: string): Promise<string> {
  const db = await createClient();
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    console.error('[storage] signature impossible', error);
    throw new DomainError("Le fichier du livre est introuvable.", 'pdf_missing', 404);
  }
  return data.signedUrl;
}

export interface UploadTicket {
  readonly bucket: string;
  readonly path: string;
  readonly token: string;
}

/**
 * Autorisation d'envoi direct navigateur → bucket. Le fichier ne transite
 * jamais par le serveur Next : seule cette signature en vient.
 */
export async function createUploadTicket(path: string): Promise<UploadTicket> {
  const db = await createClient();
  const { data, error } = await db.storage
    .from(BUCKET)
    .createSignedUploadUrl(path, { upsert: true });

  if (error || !data) {
    console.error('[storage] signature d\'envoi impossible', error);
    throw new DomainError("L'envoi n'a pas pu être autorisé.", 'upload_failed', 500);
  }
  return { bucket: BUCKET, path: data.path, token: data.token };
}

/** La signature de lecture échoue si l'objet n'existe pas : test d'existence. */
export async function exists(path: string): Promise<boolean> {
  const db = await createClient();
  const { error } = await db.storage.from(BUCKET).createSignedUrl(path, 60);
  return !error;
}

export async function remove(path: string): Promise<void> {
  const db = await createClient();
  await db.storage.from(BUCKET).remove([path]);
}
