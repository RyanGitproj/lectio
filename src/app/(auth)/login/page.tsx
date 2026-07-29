import type { Metadata } from 'next';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Connexion · Lectio' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6">
      <div className="mb-8">
        <h1 className="font-serif text-3xl text-paper-50">Lectio</h1>
        <p className="mt-1.5 text-sm text-paper-400">Lire, reformuler, retenir.</p>
      </div>
      <LoginForm next={next} />
    </main>
  );
}
