import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, formatDuration, nextUnitNumber, summarize } from './progress';
import type { BookStatus, BookWithProgress } from './book';
import { asBookId } from './ids';

describe('formatDuration', () => {
  it('renvoie null pour zéro : on n\'affiche rien plutôt que « 0 min »', () => {
    expect(formatDuration(0)).toBeNull();
    expect(formatDuration(-5)).toBeNull();
  });

  it('affiche les minutes seules sous une heure', () => {
    expect(formatDuration(45)).toBe('45 min');
  });

  it('affiche les heures rondes sans minutes', () => {
    expect(formatDuration(120)).toBe('2 h');
  });

  it('complète les minutes sur deux chiffres', () => {
    expect(formatDuration(195)).toBe('3 h 15');
    expect(formatDuration(61)).toBe('1 h 01');
  });
});

function book(overrides: {
  status: BookStatus;
  unitsDone?: number;
  unitsTotal?: number;
  minutesLeft?: number;
}): BookWithProgress {
  return {
    id: asBookId('00000000-0000-0000-0000-000000000001'),
    templateId: null,
    title: 'Livre de test',
    author: null,
    unitLabel: 'chapitre',
    totalUnits: overrides.unitsTotal ?? 10,
    minutesPerUnit: 20,
    pdfPath: null,
    pdfPageCount: null,
    pdfPageOffset: 0,
    lastPageRead: null,
    status: overrides.status,
    position: 0,
    progress: {
      ...EMPTY_PROGRESS,
      unitsTotal: overrides.unitsTotal ?? 10,
      unitsDone: overrides.unitsDone ?? 0,
      minutesLeft: overrides.minutesLeft ?? 0,
    },
  };
}

describe('summarize', () => {
  it('part de zéro sur une bibliothèque vide', () => {
    expect(summarize([])).toEqual({
      booksTotal: 0,
      booksDone: 0,
      unitsDone: 0,
      unitsTotal: 0,
      minutesLeft: 0,
    });
  });

  it('agrège les compteurs et ne compte terminés que les livres au statut « termine »', () => {
    const result = summarize([
      book({ status: 'termine', unitsDone: 10, minutesLeft: 0 }),
      book({ status: 'en_cours', unitsDone: 3, minutesLeft: 140 }),
    ]);
    expect(result.booksTotal).toBe(2);
    expect(result.booksDone).toBe(1);
    expect(result.unitsDone).toBe(13);
    expect(result.minutesLeft).toBe(140);
  });

  it('exclut le temps restant des livres abandonnés', () => {
    const result = summarize([book({ status: 'abandonne', minutesLeft: 500 })]);
    expect(result.minutesLeft).toBe(0);
    expect(result.booksTotal).toBe(1);
  });
});

describe('nextUnitNumber', () => {
  it('privilégie une unité en cours, même si une unité à lire la précède', () => {
    expect(
      nextUnitNumber([
        { number: 1, status: 'a_lire' },
        { number: 2, status: 'en_cours' },
      ]),
    ).toBe(2);
  });

  it('retombe sur la première unité à lire quand rien n\'est en cours', () => {
    expect(
      nextUnitNumber([
        { number: 1, status: 'termine' },
        { number: 2, status: 'a_lire' },
        { number: 3, status: 'a_lire' },
      ]),
    ).toBe(2);
  });

  it('renvoie null quand tout est terminé', () => {
    expect(nextUnitNumber([{ number: 1, status: 'termine' }])).toBeNull();
  });
});
