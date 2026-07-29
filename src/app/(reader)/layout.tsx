import { redirect } from 'next/navigation';
import { currentUserOrNull } from '@/core/services/session';

/**
 * Coquille de lecture. Volontairement hors de l'AppShell : la barre latérale,
 * la navigation basse et les marges du gabarit prenaient près de la moitié d'un
 * écran de téléphone. Ici le livre occupe tout le viewport, et rien ne subsiste
 * derrière (donc ni piège de focus, ni verrou de défilement à gérer).
 *
 * Le middleware protège déjà la route ; cette vérification est la seconde
 * barrière, celle qui vaut aussi si le matcher évolue mal.
 *
 * Ce layout ne déclare ni <html> ni <body> : ce serait un second layout racine,
 * et toute navigation depuis la bibliothèque deviendrait un rechargement complet.
 */
export default async function ReaderLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUserOrNull();
  if (!user) redirect('/login');

  return (
    // 100svh plutôt que dvh : le petit viewport ne bouge pas quand la barre
    // d'adresse se replie, alors que dvh change à chaque image de l'animation
    // et déclencherait une rafale de re-rendus du PDF.
    <div className="h-[100svh] overflow-hidden overscroll-none bg-ink-950">{children}</div>
  );
}
