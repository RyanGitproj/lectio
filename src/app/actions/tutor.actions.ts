'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as tutorService from '@/core/services/tutor.service';
import { asBookId, asUnitId } from '@/core/domain/ids';
import { ValidationError } from '@/core/domain/errors';
import { action, type ActionResult } from './result';

const askSchema = z.object({
  bookId: z.string().uuid(),
  unitId: z.string().uuid(),
  unitNumber: z.number().int().min(1),
  question: z.string().trim().min(3).max(2000),
  excerpt: z.string().max(8000).nullable(),
  page: z.number().int().min(1).nullable(),
});

export async function askTutor(input: unknown): Promise<ActionResult<{ answer: string }>> {
  return action(async () => {
    const parsed = askSchema.safeParse(input);
    if (!parsed.success) throw new ValidationError('Question invalide.');

    const { answer } = await tutorService.askTutor({
      ...parsed.data,
      bookId: asBookId(parsed.data.bookId),
      unitId: asUnitId(parsed.data.unitId),
    });

    revalidatePath(`/books/${parsed.data.bookId}/read/${parsed.data.unitNumber}`);
    return { answer };
  });
}
