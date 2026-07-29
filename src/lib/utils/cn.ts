/**
 * Concaténation conditionnelle de classes. clsx pour 300 octets n'apporte rien
 * ici : le projet n'a pas de variantes de composants à fusionner.
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}
