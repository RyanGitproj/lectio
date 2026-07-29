'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import * as authService from '@/core/services/auth.service';
import * as libraryService from '@/core/services/library.service';
import { failure, type ActionResult } from './result';
import { ValidationError } from '@/core/domain/errors';

const credentialsSchema = z.object({
  email: z.string().email('Adresse e-mail invalide.'),
  password: z.string().min(8, 'Au moins 8 caractères.'),
  next: z.string().startsWith('/').optional(),
});

export async function signIn(_prev: unknown, formData: FormData): Promise<ActionResult<void>> {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return failure(
      new ValidationError(
        'Vérifiez vos identifiants.',
        Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])),
      ),
    );
  }

  try {
    await authService.signInWithPassword(parsed.data.email, parsed.data.password);
    await libraryService.ensureLibraryBootstrapped();
  } catch (error) {
    return failure(error);
  }

  revalidatePath('/', 'layout');
  redirect(parsed.data.next ?? '/');
}

export async function signUp(_prev: unknown, formData: FormData): Promise<ActionResult<void>> {
  const parsed = credentialsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return failure(
      new ValidationError(
        'Vérifiez le formulaire.',
        Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])),
      ),
    );
  }

  try {
    await authService.registerWithPassword(parsed.data.email, parsed.data.password);
    await libraryService.ensureLibraryBootstrapped();
  } catch (error) {
    return failure(error);
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function signOut(): Promise<void> {
  await authService.signOutCurrentUser();
  revalidatePath('/', 'layout');
  redirect('/login');
}
