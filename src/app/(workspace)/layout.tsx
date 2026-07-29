import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { currentUserOrNull } from '@/core/services/session';

/**
 * Le middleware protège déjà ces routes ; cette vérification est la seconde
 * barrière, celle qui vaut aussi si le matcher évolue mal.
 */
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUserOrNull();
  if (!user) redirect('/login');

  return <AppShell>{children}</AppShell>;
}
