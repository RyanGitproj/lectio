'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as readingService from '@/core/services/reading.service';
import { asBookId, asUnitId } from '@/core/domain/ids';
import { NOTE_MAX_LENGTH } from '@/core/domain/note';
import { ValidationError } from '@/core/domain/errors';
import { action, type ActionResult } from './result';

const saveNoteSchema = z.object({
  unitId: z.string().uuid(),
  fieldKey: z.string().regex(/^[a-z][a-z0-9_]{0,48}$/),
  content: z.string().max(NOTE_MAX_LENGTH),
});

/**
 * Appelée par la sauvegarde automatique, donc souvent.
 * Volontairement sans revalidatePath : rafraîchir l'arbre serveur à chaque
 * frappe annulerait l'intérêt du debounce et ferait sauter le curseur.
 */
export async function saveNote(input: unknown): Promise<ActionResult<{ savedAt: string }>> {
  return action(async () => {
    const parsed = saveNoteSchema.safeParse(input);
    if (!parsed.success) throw new ValidationError('Note refusée.');

    const savedAt = await readingService.saveNote(
      asUnitId(parsed.data.unitId),
      parsed.data.fieldKey,
      parsed.data.content,
    );
    return { savedAt };
  });
}

const statusSchema = z.object({
  unitId: z.string().uuid(),
  bookId: z.string().uuid(),
  status: z.enum(['a_lire', 'en_cours', 'termine']),
});

export async function setUnitStatus(input: unknown): Promise<ActionResult<void>> {
  return action(async () => {
    const parsed = statusSchema.safeParse(input);
    if (!parsed.success) throw new ValidationError('Statut invalide.');

    await readingService.setUnitStatus(asUnitId(parsed.data.unitId), parsed.data.status);

    // Ici la revalidation est justifiée : la progression et la révision changent.
    revalidatePath('/');
    revalidatePath(`/books/${parsed.data.bookId}`);
    revalidatePath(`/books/${parsed.data.bookId}/review`);
  });
}

const positionSchema = z.object({ bookId: z.string().uuid(), page: z.number().int().min(1) });

/** Position de lecture : écriture silencieuse, aucun retour attendu par l'UI. */
export async function saveReadingPosition(input: unknown): Promise<void> {
  const parsed = positionSchema.safeParse(input);
  if (!parsed.success) return;
  try {
    await readingService.saveReadingPosition(asBookId(parsed.data.bookId), parsed.data.page);
  } catch (error) {
    console.error('[reading-position]', error);
  }
}
