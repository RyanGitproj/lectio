/**
 * Erreurs métier. Elles portent un message destiné à l'utilisateur : les
 * adaptateurs (Server Actions, route handlers) les traduisent en réponse
 * sans avoir à réinterpréter un code technique.
 */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(what: string) {
    super(`${what} introuvable.`, 'not_found', 404);
  }
}

export class UnauthorizedError extends DomainError {
  constructor() {
    super('Session expirée. Reconnectez-vous.', 'unauthorized', 401);
  }
}

export class ValidationError extends DomainError {
  constructor(
    message: string,
    readonly fields: Readonly<Record<string, string>> = {},
  ) {
    super(message, 'validation', 422);
  }
}

export class ConfigurationError extends DomainError {
  constructor(message: string) {
    super(message, 'configuration', 503);
  }
}

export function toUserMessage(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  return "Quelque chose n'a pas fonctionné. Réessayez.";
}
