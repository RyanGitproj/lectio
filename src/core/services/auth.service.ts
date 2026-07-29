import 'server-only';
import { createClient } from '@/data/supabase/server';
import { DomainError } from '@/core/domain/errors';

/**
 * Authentification. Isole Supabase Auth du reste : les actions ne connaissent
 * ni le SDK ni ses codes d'erreur.
 */
export async function signInWithPassword(email: string, password: string): Promise<void> {
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({ email, password });

  if (error) {
    // Message identique pour un compte inconnu et un mot de passe faux :
    // ne pas révéler quelles adresses existent.
    throw new DomainError('Identifiants incorrects.', 'bad_credentials', 401);
  }
}

export async function registerWithPassword(email: string, password: string): Promise<void> {
  const db = await createClient();
  const { error } = await db.auth.signUp({ email, password });
  if (error) throw new DomainError(error.message, 'signup_failed', 400);
}

export async function signOutCurrentUser(): Promise<void> {
  const db = await createClient();
  await db.auth.signOut();
}
