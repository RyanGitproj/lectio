import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 text-center">
      <h1 className="font-serif text-2xl text-paper-50">Page introuvable</h1>
      <p className="mt-2 text-sm text-paper-400">
        Ce livre ou cette unité n&apos;existe pas, ou plus.
      </p>
      <Link href="/" className="mt-6 text-sm text-patina-400 hover:text-patina-500">
        Retour à la bibliothèque
      </Link>
    </main>
  );
}
