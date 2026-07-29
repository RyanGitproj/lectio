import Link from 'next/link';
import { signOut } from '@/app/actions/auth.actions';
import { NavLink } from './nav-link';

/**
 * Navigation : latérale au-dessus de 1024px, barre basse en dessous.
 * Trois entrées seulement ; au-delà, une navigation devient un menu.
 */
const LINKS = [
  { href: '/', label: 'Bibliothèque', exact: true },
  { href: '/search', label: 'Recherche', exact: false },
  { href: '/templates', label: 'Modèles', exact: false },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden w-56 shrink-0 border-r border-ink-800 px-4 py-6 lg:block">
        <Link href="/" className="mb-8 block font-serif text-xl text-paper-50">
          Lectio
        </Link>
        <nav className="flex flex-col gap-0.5">
          {LINKS.map((link) => (
            <NavLink key={link.href} {...link} />
          ))}
        </nav>
        <form action={signOut} className="mt-8">
          <button className="text-[13px] text-paper-600 transition-colors hover:text-paper-200">
            Se déconnecter
          </button>
        </form>
      </aside>

      <div className="flex-1 pb-16 lg:pb-0">
        {/* Le viewport est en viewport-fit: cover pour le lecteur : sans ces
            retraits, le contenu passerait sous l'encoche en paysage. */}
        <main
          className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-10"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          {children}
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-ink-800
                   bg-ink-900/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {LINKS.map((link) => (
          <NavLink key={link.href} {...link} variant="tab" />
        ))}
      </nav>
    </div>
  );
}
