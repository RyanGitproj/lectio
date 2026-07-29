import type { ReactNode } from 'react';

/** Un écran vide est une invitation à agir, pas un constat d'absence. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-ink-600 px-6 py-12 text-center">
      <p className="font-serif text-lg text-paper-50">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-paper-400">
        {description}
      </p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}
