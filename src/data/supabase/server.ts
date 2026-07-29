import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { env } from '@/lib/env';
import type { Database } from './database.types';

/**
 * Client Supabase pour Server Components, Server Actions et Route Handlers.
 * Non mémoïsé : le store de cookies diffère d'une requête à l'autre.
 *
 * Les Server Components ne peuvent pas écrire de cookies ; l'échec d'écriture
 * y est donc normal et silencieux : le middleware se charge du rafraîchissement
 * de session.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          /* Server Component : lecture seule. Géré par le middleware. */
        }
      },
    },
  });
}
