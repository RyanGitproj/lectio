import { toUserMessage } from '@/core/domain/errors';
import { ValidationError } from '@/core/domain/errors';

/**
 * Retour uniforme des Server Actions. Une action ne lève jamais vers le client :
 * les erreurs de production sont masquées par Next, ce qui rendrait tout échec
 * indistinct. On renvoie un message exploitable à l'écran.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Readonly<Record<string, string>> };

export const success = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export function failure(error: unknown): ActionResult<never> {
  if (error instanceof ValidationError) {
    return { ok: false, error: error.message, fields: error.fields };
  }
  return { ok: false, error: toUserMessage(error) };
}

/** Enrobe le corps d'une action : le try/catch n'est pas répété partout. */
export async function action<T>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return success(await run());
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'ValidationError') {
      console.error('[action]', error);
    }
    return failure(error);
  }
}
