import type { UnitId } from './ids';

export interface Note {
  readonly unitId: UnitId;
  readonly fieldKey: string;
  readonly content: string;
  readonly updatedAt: string;
}

export type NoteMap = Readonly<Record<string, string>>;

export function toNoteMap(notes: readonly Note[]): NoteMap {
  return Object.fromEntries(notes.map((n) => [n.fieldKey, n.content]));
}

export function isBlank(content: string): boolean {
  return content.trim().length === 0;
}

/** Limite alignée sur la contrainte applicative, pas sur une limite technique. */
export const NOTE_MAX_LENGTH = 8_000;
