import 'server-only';
import * as explanationsRepo from '@/data/repositories/explanations.repo';
import * as booksRepo from '@/data/repositories/books.repo';
import { env, isTutorEnabled } from '@/lib/env';
import { ConfigurationError, DomainError, ValidationError } from '@/core/domain/errors';
import { unitName } from '@/core/domain/unit';
import type { BookId, UnitId } from '@/core/domain/ids';

/**
 * Tuteur de lecture.
 *
 * Contrat, tenu par construction et non par consigne :
 *   - il ne reçoit jamais les notes de l'utilisateur ;
 *   - il n'écrit que dans la table `explanations` ;
 *   - `explanations` est hors de la vue `unit_summaries`, donc hors révision.
 * Aucun chemin de code ne permet à une réponse du modèle d'atterrir dans
 * un champ de fiche.
 */

const SYSTEM_PROMPT = `Tu aides un lecteur francophone à comprendre un livre qu'il lit.

Règles :
- Réponds uniquement à partir du passage fourni. Si le passage ne suffit pas, dis-le.
- Explique le contexte, le vocabulaire, les références historiques, la logique de l'argument.
- Ne résume jamais le chapitre entier : le lecteur doit le lire lui-même.
- Ne propose jamais de formulation à recopier dans ses notes.
- Français clair, 150 mots maximum, pas de liste à puces sauf énumération réelle.`;

// Les modèles gratuits sont lents, et un repli ajoute une tentative.
const REQUEST_TIMEOUT_MS = 45_000;

export interface AskTutorCommand {
  bookId: BookId;
  unitId: UnitId;
  unitNumber: number;
  question: string;
  excerpt: string | null;
  page: number | null;
}

export interface TutorAnswer {
  readonly answer: string;
  readonly model: string;
}

export async function askTutor(command: AskTutorCommand): Promise<TutorAnswer> {
  if (!isTutorEnabled) {
    throw new ConfigurationError(
      "Le tuteur n'est pas configuré. Ajoutez OPENROUTER_API_KEY à votre .env.local.",
    );
  }

  const question = command.question.trim();
  if (question.length < 3) {
    throw new ValidationError('Posez une question un peu plus précise.');
  }

  const book = await booksRepo.findById(command.bookId);
  const reply = await callModel(buildUserPrompt(command, book.title, book.unitLabel));

  await explanationsRepo.save({
    unitId: command.unitId,
    question,
    excerpt: command.excerpt,
    answer: reply.answer,
    page: command.page,
    model: reply.model,
  });

  return reply;
}

function buildUserPrompt(
  command: AskTutorCommand,
  bookTitle: string,
  unitLabel: string,
): string {
  const parts = [
    `Livre : ${bookTitle}`,
    `Section : ${unitName(unitLabel, command.unitNumber)}`,
  ];
  if (command.page) parts.push(`Page du PDF : ${command.page}`);
  if (command.excerpt) parts.push(`\nPassage :\n"""\n${command.excerpt.slice(0, 6000)}\n"""`);
  parts.push(`\nQuestion : ${command.question.trim()}`);
  return parts.join('\n');
}

async function callModel(userPrompt: string): Promise<TutorAnswer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': env.APP_URL,
        'X-Title': 'Lectio',
      },
      body: JSON.stringify({
        // `models` plutôt que `model` : OpenRouter passe au suivant si le
        // premier est indisponible, sans aller-retour supplémentaire.
        models: env.OPENROUTER_MODELS,
        max_tokens: 600,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      console.error('[tutor] réponse en erreur', response.status, await response.text());
      // 429 : les modèles gratuits partagent un quota entre tous leurs
      // utilisateurs. C'est passager, il faut le dire plutôt que laisser
      // croire à une panne.
      if (response.status === 429) {
        throw new DomainError(
          'Le tuteur est momentanément saturé (modèle gratuit). Réessayez dans un instant.',
          'tutor_rate_limited',
          429,
        );
      }
      throw new DomainError("Le tuteur n'a pas répondu. Réessayez.", 'tutor_upstream', 502);
    }

    const payload = (await response.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new DomainError('Le tuteur a renvoyé une réponse vide.', 'tutor_empty', 502);
    }
    // Le modèle réellement servi, qui n'est pas toujours le premier demandé.
    return { answer: content, model: payload.model ?? env.OPENROUTER_MODELS[0] };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new DomainError('Le tuteur met trop de temps. Réessayez.', 'tutor_timeout', 504);
    }
    console.error('[tutor] appel impossible', error);
    throw new DomainError('Le tuteur est injoignable.', 'tutor_unreachable', 502);
  } finally {
    clearTimeout(timeout);
  }
}
