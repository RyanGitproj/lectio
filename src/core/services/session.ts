import 'server-only';
import { cache } from 'react';
import { createClient } from '@/data/supabase/server';
import { UnauthorizedError } from '@/core/domain/errors';
import { asUserId } from '@/core/domain/ids';
import type { UserId } from '@/core/domain/ids';

/**
 * Utilisateur courant. Mémoïsé par requête : plusieurs Server Components
 * peuvent l'appeler sans multiplier les vérifications de jeton.
 *
 * getUser() et non getSession() : seul getUser valide le JWT auprès du serveur
 * d'authentification. getSession fait confiance au cookie, qui est falsifiable.
 */
export const currentUser = cache(async (): Promise<UserId> => {
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new UnauthorizedError();
  return asUserId(data.user.id);
});

export const currentUserOrNull = cache(async (): Promise<UserId | null> => {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  return data.user ? asUserId(data.user.id) : null;
});
