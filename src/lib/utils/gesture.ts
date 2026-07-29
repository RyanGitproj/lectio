/**
 * Décision des gestes tactiles du lecteur, en fonctions pures.
 *
 * Tout ce qui relève du jugement (« ce mouvement est-il un glissement ? ») vit
 * ici plutôt que dans le hook : c'est la seule logique subtile du lecteur, et
 * c'est la seule qui se teste sans DOM.
 */

/** En deçà, le doigt n'a pas encore dit où il va. */
export const DIRECTION_LOCK_PX = 10;
/** Cône d'environ 34 degrés autour de l'horizontale. */
export const DIRECTION_RATIO = 1.5;

export const SWIPE_MIN_PX = 56;
export const SWIPE_MAX_PX = 120;
export const SWIPE_WIDTH_RATIO = 0.2;

/** Un mouvement bref mais franc vaut un long glissement. */
export const FLICK_MIN_PX = 24;
export const FLICK_VELOCITY_PX_PER_MS = 0.45;

export const TAP_MAX_PX = 8;
export const TAP_MAX_MS = 300;

/** Sur iOS, un geste parti du bord déclenche le retour du navigateur. */
export const EDGE_GUARD_PX = 24;

export type Direction = 'undecided' | 'horizontal' | 'vertical';

/**
 * Le doute part au vertical : laisser défiler est moins destructeur que
 * tourner une page par erreur.
 */
export function lockDirection(dx: number, dy: number): Direction {
  if (Math.hypot(dx, dy) < DIRECTION_LOCK_PX) return 'undecided';
  return Math.abs(dx) > Math.abs(dy) * DIRECTION_RATIO ? 'horizontal' : 'vertical';
}

/**
 * Distance à parcourir pour tourner la page : proportionnelle à la largeur,
 * bornée pour rester à portée de pouce sur téléphone comme sur tablette.
 */
export function swipeThreshold(containerWidth: number): number {
  const proportional = containerWidth * SWIPE_WIDTH_RATIO;
  return Math.max(SWIPE_MIN_PX, Math.min(SWIPE_MAX_PX, proportional));
}

/** -1 page précédente, +1 page suivante, 0 rien. */
export function commitSwipe(input: {
  dx: number;
  velocityPxPerMs: number;
  containerWidth: number;
}): -1 | 0 | 1 {
  const { dx, velocityPxPerMs, containerWidth } = input;

  const farEnough = Math.abs(dx) >= swipeThreshold(containerWidth);
  const flicked =
    Math.abs(dx) >= FLICK_MIN_PX && Math.abs(velocityPxPerMs) >= FLICK_VELOCITY_PX_PER_MS;

  if (!farEnough && !flicked) return 0;
  // Le doigt va vers la gauche : la page part à gauche, la suivante arrive.
  return dx < 0 ? 1 : -1;
}

export function isTap(input: { dx: number; dy: number; durationMs: number }): boolean {
  return Math.hypot(input.dx, input.dy) <= TAP_MAX_PX && input.durationMs <= TAP_MAX_MS;
}

export function isEdgeStart(startX: number, containerWidth: number): boolean {
  return startX <= EDGE_GUARD_PX || startX >= containerWidth - EDGE_GUARD_PX;
}

/**
 * Suivi du doigt : la page résiste au lieu de coller au pixel, et bute plus
 * durement quand il n'y a pas de page derrière.
 */
export function dragOffset(dx: number, blocked: boolean): number {
  const damping = blocked ? 0.15 : 0.35;
  const cap = blocked ? 20 : 44;
  return Math.max(-cap, Math.min(cap, dx * damping));
}
