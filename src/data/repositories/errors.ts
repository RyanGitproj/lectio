import type { PostgrestError } from '@supabase/supabase-js';
import { DomainError, NotFoundError } from '@/core/domain/errors';

/**
 * Traduit une erreur Postgres en erreur de domaine. Les codes SQLSTATE
 * significatifs sont mappés ; le reste remonte comme erreur générique, avec
 * le détail en log serveur plutôt qu'à l'écran.
 */
export function rethrow(error: PostgrestError, context: string): never {
  console.error(`[db] ${context}`, { code: error.code, message: error.message });

  switch (error.code) {
    case 'PGRST116':
      throw new NotFoundError(context);
    case '23505':
      throw new DomainError('Cet élément existe déjà.', 'conflict', 409);
    case '23503':
      throw new DomainError('Référence invalide.', 'foreign_key', 409);
    case '23514':
      throw new DomainError(
        error.message.includes('ne peut pas être supprimé')
          ? error.message
          : 'Valeur refusée par la base.',
        'check_violation',
        422,
      );
    case '42501':
      throw new DomainError("Accès refusé.", 'forbidden', 403);
    default:
      throw new DomainError("La base de données n'a pas répondu comme prévu.", 'db_error', 500);
  }
}

export function unwrap<T>(
  result: { data: T | null; error: PostgrestError | null },
  context: string,
): T {
  if (result.error) rethrow(result.error, context);
  if (result.data === null) throw new NotFoundError(context);
  return result.data;
}

export function unwrapList<T>(
  result: { data: T[] | null; error: PostgrestError | null },
  context: string,
): T[] {
  if (result.error) rethrow(result.error, context);
  return result.data ?? [];
}
