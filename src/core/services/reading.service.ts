import 'server-only';
import * as booksRepo from '@/data/repositories/books.repo';
import * as unitsRepo from '@/data/repositories/units.repo';
import * as notesRepo from '@/data/repositories/notes.repo';
import * as templatesRepo from '@/data/repositories/templates.repo';
import * as explanationsRepo from '@/data/repositories/explanations.repo';
import * as bookService from './book.service';
import { toNoteMap } from '@/core/domain/note';
import { openingPage } from '@/core/domain/book';
import { NOTE_MAX_LENGTH } from '@/core/domain/note';
import { ValidationError } from '@/core/domain/errors';
import type { BookId, UnitId } from '@/core/domain/ids';
import type { BookWithProgress } from '@/core/domain/book';
import type { NoteMap } from '@/core/domain/note';
import type { NoteTemplate } from '@/core/domain/template';
import type { Unit, UnitStatus } from '@/core/domain/unit';
import type { Explanation } from '@/core/domain/explanation';

export interface ReadingSession {
  readonly book: BookWithProgress;
  readonly unit: Unit;
  readonly template: NoteTemplate | null;
  readonly notes: NoteMap;
  readonly explanations: readonly Explanation[];
  readonly pdfUrl: string | null;
  readonly initialPage: number;
  readonly neighbours: { previous: number | null; next: number | null };
}

/**
 * Tout ce que l'écran de lecture affiche, en une seule composition.
 * Les appels indépendants sont parallélisés : sur une connexion mobile,
 * la latence cumulée de six requêtes séquentielles se verrait.
 */
export async function getReadingSession(
  bookId: BookId,
  unitNumber: number,
): Promise<ReadingSession> {
  const [book, unit] = await Promise.all([
    booksRepo.findById(bookId),
    unitsRepo.findByNumber(bookId, unitNumber),
  ]);

  const [template, notes, explanations, pdfUrl] = await Promise.all([
    book.templateId ? templatesRepo.findById(book.templateId) : Promise.resolve(null),
    notesRepo.listByUnit(unit.id),
    explanationsRepo.listByUnit(unit.id),
    bookService.getPdfUrl(book),
  ]);

  return {
    book,
    unit,
    template,
    notes: toNoteMap(notes),
    explanations,
    pdfUrl,
    initialPage: openingPage(book, unit.pageStart),
    neighbours: {
      previous: unitNumber > 1 ? unitNumber - 1 : null,
      next: unitNumber < book.totalUnits ? unitNumber + 1 : null,
    },
  };
}

export async function saveNote(
  unitId: UnitId,
  fieldKey: string,
  content: string,
): Promise<string> {
  if (content.length > NOTE_MAX_LENGTH) {
    throw new ValidationError(
      `Cette note dépasse ${NOTE_MAX_LENGTH.toLocaleString('fr-FR')} caractères.`,
    );
  }

  // Écrire dans une unité encore « à lire » signifie qu'on l'a commencée.
  await unitsRepo.markStartedIfUntouched(unitId);
  return notesRepo.save(unitId, fieldKey, content.trim());
}

export async function setUnitStatus(unitId: UnitId, status: UnitStatus): Promise<void> {
  await unitsRepo.setStatus(unitId, status);
}

export async function saveReadingPosition(bookId: BookId, pdfPage: number): Promise<void> {
  if (pdfPage < 1) return;
  await booksRepo.saveReadingPosition(bookId, pdfPage);
}
