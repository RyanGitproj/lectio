import { NextResponse } from 'next/server';
import { z } from 'zod';
import * as tutorService from '@/core/services/tutor.service';
import { currentUserOrNull } from '@/core/services/session';
import { asBookId, asUnitId } from '@/core/domain/ids';
import { DomainError } from '@/core/domain/errors';

/**
 * Le tuteur est aussi exposé en HTTP, en plus de la Server Action.
 * L'action sert l'interface web ; cette route existe pour un client externe
 * éventuel (raccourci mobile, script) sans dupliquer la logique : les deux
 * appellent le même service.
 */
const schema = z.object({
  bookId: z.string().uuid(),
  unitId: z.string().uuid(),
  unitNumber: z.number().int().min(1),
  question: z.string().trim().min(3).max(2000),
  excerpt: z.string().max(8000).nullable().default(null),
  page: z.number().int().min(1).nullable().default(null),
});

export async function POST(request: Request) {
  const user = await currentUserOrNull();
  if (!user) {
    return NextResponse.json({ error: 'Non authentifié.' }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 422 });
  }

  try {
    const result = await tutorService.askTutor({
      ...parsed.data,
      bookId: asBookId(parsed.data.bookId),
      unitId: asUnitId(parsed.data.unitId),
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DomainError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[api/tutor]', error);
    return NextResponse.json({ error: 'Erreur interne.' }, { status: 500 });
  }
}
