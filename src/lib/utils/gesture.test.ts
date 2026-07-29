import { describe, expect, it } from 'vitest';
import {
  commitSwipe,
  dragOffset,
  isEdgeStart,
  isTap,
  lockDirection,
  swipeThreshold,
} from './gesture';

describe('lockDirection', () => {
  it("attend que le doigt se prononce", () => {
    expect(lockDirection(4, 3)).toBe('undecided');
  });

  it('reconnaît un mouvement franchement horizontal', () => {
    expect(lockDirection(40, 10)).toBe('horizontal');
  });

  it('envoie la diagonale au vertical : le doute doit laisser défiler', () => {
    expect(lockDirection(30, 30)).toBe('vertical');
  });

  it('reconnaît un défilement vertical', () => {
    expect(lockDirection(5, 40)).toBe('vertical');
  });
});

describe('swipeThreshold', () => {
  it('ne descend pas sous le plancher sur un conteneur étroit', () => {
    expect(swipeThreshold(200)).toBe(56);
  });

  it('reste proportionnel sur un écran de téléphone', () => {
    expect(swipeThreshold(390)).toBe(78);
  });

  it('plafonne sur un grand écran, pour ne pas exiger un geste démesuré', () => {
    expect(swipeThreshold(2000)).toBe(120);
  });
});

describe('commitSwipe', () => {
  const width = 390; // seuil de 78 px

  it('ignore un mouvement trop court et trop lent', () => {
    expect(commitSwipe({ dx: -30, velocityPxPerMs: 0.1, containerWidth: width })).toBe(0);
  });

  it('accepte un mouvement long, même lent', () => {
    expect(commitSwipe({ dx: -90, velocityPxPerMs: 0.05, containerWidth: width })).toBe(1);
  });

  it('accepte un mouvement court mais vif', () => {
    expect(commitSwipe({ dx: -30, velocityPxPerMs: 0.8, containerWidth: width })).toBe(1);
  });

  it('refuse un mouvement vif mais quasi immobile', () => {
    expect(commitSwipe({ dx: -12, velocityPxPerMs: 2, containerWidth: width })).toBe(0);
  });

  it('le doigt vers la gauche amène la page suivante', () => {
    expect(commitSwipe({ dx: -120, velocityPxPerMs: 0.5, containerWidth: width })).toBe(1);
  });

  it('le doigt vers la droite ramène la page précédente', () => {
    expect(commitSwipe({ dx: 120, velocityPxPerMs: 0.5, containerWidth: width })).toBe(-1);
  });
});

describe('isTap', () => {
  it('accepte un appui bref et immobile', () => {
    expect(isTap({ dx: 2, dy: 3, durationMs: 120 })).toBe(true);
  });

  it("refuse un appui qui a bougé : c'est le début d'un glissement", () => {
    expect(isTap({ dx: 20, dy: 0, durationMs: 120 })).toBe(false);
  });

  it('refuse un appui prolongé', () => {
    expect(isTap({ dx: 1, dy: 1, durationMs: 900 })).toBe(false);
  });
});

describe('isEdgeStart', () => {
  it('écarte les gestes partis du bord gauche (retour du navigateur)', () => {
    expect(isEdgeStart(10, 390)).toBe(true);
  });

  it('écarte les gestes partis du bord droit', () => {
    expect(isEdgeStart(380, 390)).toBe(true);
  });

  it('accepte un geste parti du centre', () => {
    expect(isEdgeStart(195, 390)).toBe(false);
  });
});

describe('dragOffset', () => {
  it('amortit le suivi du doigt', () => {
    expect(dragOffset(100, false)).toBeCloseTo(35);
  });

  it('plafonne pour ne pas promettre une animation qui ne viendra pas', () => {
    expect(dragOffset(1000, false)).toBe(44);
  });

  it('résiste davantage en butée, et plafonne plus bas', () => {
    expect(dragOffset(1000, true)).toBe(20);
    expect(dragOffset(-1000, true)).toBe(-20);
  });
});
