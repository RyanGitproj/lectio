const dateFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
const relative = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });

export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return dateFormatter.format(new Date(iso));
}

/** « il y a 3 jours ». Utilisé sur les cartes de livre pour situer la dernière séance. */
export function formatRelative(iso: string | null): string | null {
  if (!iso) return null;
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days === 0) return "aujourd'hui";
  if (days < 30) return relative.format(-days, 'day');
  return relative.format(-Math.round(days / 30), 'month');
}

export const pluralize = (n: number, one: string, many = `${one}s`) => (n > 1 ? many : one);
