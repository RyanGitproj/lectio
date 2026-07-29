'use client';
import { useRef, useState } from 'react';
import { confirmPdfUpload, requestPdfUpload } from '@/app/actions/books.actions';
import { createClient } from '@/data/supabase/browser';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import type { BookId } from '@/core/domain/ids';

/**
 * Envoi du PDF, directement du navigateur vers le bucket : un livre pèse des
 * dizaines de Mo, bien au-delà de ce qu'une Server Action accepte. Le serveur
 * signe l'autorisation, le navigateur téléverse, le serveur confirme.
 * Le nombre de pages est lu côté navigateur avant l'envoi : le serveur n'a
 * pas à ouvrir le fichier pour connaître sa pagination.
 */
export function PdfUploader({ bookId, className }: { bookId: BookId; className?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readPageCount = async (file: File) => {
    setFileName(file.name);
    setError(null);
    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      setPageCount(doc.numPages);
      void doc.destroy();
    } catch {
      setPageCount(null); /* Le fichier partira sans pagination connue : sans conséquence. */
    }
  };

  const send = async () => {
    const file = inputRef.current?.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('Seuls les fichiers PDF sont acceptés.');
      return;
    }

    setPending(true);
    setError(null);
    try {
      const ticket = await requestPdfUpload(bookId);
      if (!ticket.ok) {
        setError(ticket.error);
        return;
      }

      const storage = createClient().storage.from(ticket.data.bucket);
      const uploaded = await storage.uploadToSignedUrl(ticket.data.path, ticket.data.token, file, {
        contentType: 'application/pdf',
      });
      if (uploaded.error) {
        setError("L'envoi a échoué. Vérifiez la taille du fichier (200 Mo max) et réessayez.");
        return;
      }

      const confirmed = await confirmPdfUpload(bookId, pageCount);
      if (!confirmed.ok) setError(confirmed.error);
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className={cn('rounded-card border border-dashed border-ink-600 p-4', className)}
    >
      <p className="text-sm text-paper-200">Ajouter le PDF de ce livre</p>
      <p className="mt-1 text-xs text-paper-600">
        Il reste privé : seul votre compte peut l&apos;ouvrir.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer text-[13px] text-patina-400 hover:text-patina-500">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            required
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readPageCount(file);
            }}
          />
          {fileName ?? 'Choisir un fichier…'}
        </label>

        {fileName && (
          <Button type="submit" size="sm" variant="primary" disabled={pending}>
            {pending ? 'Envoi…' : 'Envoyer'}
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
