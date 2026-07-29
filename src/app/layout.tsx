import type { Metadata, Viewport } from 'next';
// Polices auto-hébergées : le build tourne hors-ligne, aucun appel à Google.
import '@fontsource-variable/inter-tight';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/newsreader/wght-italic.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lectio',
  description: 'Lire, reformuler, retenir.',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Lectio' },
};

export const viewport: Viewport = {
  themeColor: '#141312',
  // Le lecteur PDF gère son propre ajustement ; le zoom reste autorisé
  // pour l'accessibilité.
  width: 'device-width',
  initialScale: 1,
  // Sans cover, tous les env(safe-area-inset-*) valent zéro : les barres du
  // lecteur passeraient sous l'encoche et l'indicateur d'accueil.
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
