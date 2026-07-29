import type { BookId, UnitId } from './ids';

export const UNIT_STATUSES = ['a_lire', 'en_cours', 'termine'] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const UNIT_STATUS_LABEL: Record<UnitStatus, string> = {
  a_lire: 'à lire',
  en_cours: 'en cours',
  termine: 'terminé',
};

export interface Unit {
  readonly id: UnitId;
  readonly bookId: BookId;
  readonly number: number;
  readonly title: string | null;
  readonly status: UnitStatus;
  readonly pageStart: number | null;
  readonly pageEnd: number | null;
  readonly completedAt: string | null;
}

/** « loi 15 », « chapitre 3 » : le vocabulaire vient du livre. */
export function unitName(unitLabel: string, number: number): string {
  return `${unitLabel} ${number}`;
}

export function isReadable(unit: Unit): boolean {
  return unit.pageStart !== null;
}
