'use client';
import { useState, useTransition } from 'react';
import { askTutor } from '@/app/actions/tutor.actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { formatRelative } from '@/lib/utils/format';
import type { BookId, UnitId } from '@/core/domain/ids';
import type { Explanation } from '@/core/domain/explanation';

/**
 * Le tuteur. Ses réponses sont visuellement distinctes des notes : bordure
 * latérale, fond légèrement décalé, pas de serif. Aucun bouton ne permet de
 * recopier une réponse dans un champ. C'est délibéré, pas un oubli.
 */
export function TutorPanel({
  bookId,
  unitId,
  unitNumber,
  excerpt,
  page,
  history,
}: {
  bookId: BookId;
  unitId: UnitId;
  unitNumber: number;
  excerpt: string | null;
  page: number | null;
  history: readonly Explanation[];
}) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const ask = () => {
    if (question.trim().length < 3) return;
    setError(null);
    setAnswer(null);

    startTransition(async () => {
      const result = await askTutor({
        bookId, unitId, unitNumber,
        question: question.trim(),
        excerpt,
        page,
      });

      if (result.ok) {
        setAnswer(result.data.answer);
        setQuestion('');
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex gap-2">
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                ask();
              }
            }}
            placeholder="Qui est Cesare Borgia ? Que veut dire « armes auxiliaires » ?"
            disabled={pending}
          />
          <Button variant="primary" onClick={ask} disabled={pending || question.trim().length < 3}>
            {pending ? '…' : 'Demander'}
          </Button>
        </div>

        {excerpt ? (
          <p className="mt-1.5 text-xs text-paper-600">
            Le passage sélectionné {page && `(page ${page}) `}est joint à la question.
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-paper-600">
            Sélectionnez un passage dans le PDF pour une réponse plus précise.
          </p>
        )}

        {error && (
          <p role="alert" className="mt-2 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>

      {answer && <Answer text={answer} />}

      {history.length > 0 && (
        <div className="border-t border-ink-700 pt-4">
          <p className="mb-3 text-[11px] uppercase tracking-[0.14em] text-paper-600">
            Déjà demandé
          </p>
          <ul className="flex flex-col gap-3">
            {history.map((item) => (
              <li key={item.id}>
                <p className="text-[13px] text-paper-200">{item.question}</p>
                <p className="mt-0.5 text-[11px] text-paper-600">
                  {formatRelative(item.createdAt)}
                  {item.page && ` · page ${item.page}`}
                </p>
                <Answer text={item.answer} compact />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Answer({ text, compact = false }: { text: string; compact?: boolean }) {
  return (
    <div
      className={`border-l-2 border-patina-600 bg-ink-850 px-3 ${compact ? 'mt-1.5 py-2' : 'py-3'}`}
    >
      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-paper-200">{text}</p>
      <p className="mt-2 text-[10px] uppercase tracking-wider text-paper-600">
        Explication générée, hors de vos notes et de la révision
      </p>
    </div>
  );
}
