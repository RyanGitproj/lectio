'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => console.error('[boundary]', error), [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 text-center">
      <h1 className="font-serif text-2xl text-paper-50">Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-2 text-sm text-paper-400">
        Vos notes sont enregistrées. Réessayez, ou revenez à la bibliothèque.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={reset}>Réessayer</Button>
        <Link href="/" className="inline-flex h-10 items-center px-4 text-sm text-paper-400">
          Bibliothèque
        </Link>
      </div>
    </main>
  );
}
