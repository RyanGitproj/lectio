import { describe, expect, it } from 'vitest';
import { openingPage, toPdfPage, toPrintedPage, type Book } from './book';
import { asBookId } from './ids';

function book(overrides: Partial<Pick<Book, 'pdfPageOffset' | 'lastPageRead'>> = {}): Book {
  return {
    id: asBookId('00000000-0000-0000-0000-000000000001'),
    templateId: null,
    title: 'Livre de test',
    author: null,
    unitLabel: 'chapitre',
    totalUnits: 10,
    minutesPerUnit: 20,
    pdfPath: null,
    pdfPageCount: null,
    pdfPageOffset: 0,
    lastPageRead: null,
    status: 'en_cours',
    position: 0,
    ...overrides,
  };
}

describe('conversion page imprimée / page PDF', () => {
  it('applique l\'offset des pages liminaires dans les deux sens', () => {
    const b = book({ pdfPageOffset: 14 });
    expect(toPdfPage(b, 1)).toBe(15);
    expect(toPrintedPage(b, 15)).toBe(1);
  });

  it('ne descend jamais sous la page 1 du PDF', () => {
    const b = book({ pdfPageOffset: -10 });
    expect(toPdfPage(b, 3)).toBe(1);
  });
});

describe('openingPage', () => {
  it('reprend là où la lecture s\'est arrêtée en priorité', () => {
    const b = book({ lastPageRead: 131, pdfPageOffset: 14 });
    expect(openingPage(b, 50)).toBe(131);
  });

  it('ouvre au début de l\'unité (converti en page PDF) sinon', () => {
    const b = book({ pdfPageOffset: 14 });
    expect(openingPage(b, 50)).toBe(64);
  });

  it('ouvre à la première page sans reprise ni début d\'unité', () => {
    expect(openingPage(book(), null)).toBe(1);
  });
});
