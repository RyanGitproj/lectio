/** Dérive une clé de champ valide (^[a-z][a-z0-9_]{0,48}$) depuis un libellé. */
export function toFieldKey(label: string): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 49);

  return /^[a-z]/.test(base) ? base : `champ_${base}`.slice(0, 49);
}
