/**
 * Échelle d'ajustement d'une page PDF dans son conteneur.
 *
 * Extrait du lecteur pour une raison précise : un conteneur masqué renvoie des
 * dimensions nulles, l'échelle devenait alors négative et la largeur du canvas,
 * qui est un entier non signé, se convertissait en plusieurs milliards. Le
 * garde-fou mérite d'être testable plutôt que noyé dans un effet.
 */

/** Rembourrage du conteneur, retranché de l'espace disponible. */
export const FIT_PADDING_PX = 16;

/** En deçà, le conteneur est masqué ou en cours de mise en page : on ne rend pas. */
export const MIN_CONTAINER_PX = 64;

/** Renvoie null quand il n'y a rien à peindre. */
export function computeFitScale(input: {
  containerWidth: number;
  containerHeight: number;
  pageWidth: number;
  pageHeight: number;
}): number | null {
  const { containerWidth, containerHeight, pageWidth, pageHeight } = input;

  if (containerWidth < MIN_CONTAINER_PX || containerHeight < MIN_CONTAINER_PX) return null;
  if (pageWidth <= 0 || pageHeight <= 0) return null;

  // La page tient entière : c'est la hauteur qui contraint le plus souvent.
  return Math.min(
    (containerWidth - FIT_PADDING_PX) / pageWidth,
    (containerHeight - FIT_PADDING_PX) / pageHeight,
  );
}
