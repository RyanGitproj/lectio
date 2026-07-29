import { describe, expect, it } from 'vitest';
import { computeFitScale } from './pdf-fit';

const page = { pageWidth: 420, pageHeight: 595 }; // A5 portrait

describe('computeFitScale', () => {
  it('ajuste sur la hauteur quand le conteneur est large', () => {
    const scale = computeFitScale({ containerWidth: 1200, containerHeight: 800, ...page });
    expect(scale).toBeCloseTo((800 - 16) / 595);
  });

  it('ajuste sur la largeur quand le conteneur est étroit', () => {
    const scale = computeFitScale({ containerWidth: 300, containerHeight: 900, ...page });
    expect(scale).toBeCloseTo((300 - 16) / 420);
  });

  it('renvoie null sur un conteneur masqué, plutôt qu\'une échelle négative', () => {
    expect(computeFitScale({ containerWidth: 0, containerHeight: 0, ...page })).toBeNull();
  });

  it('renvoie null tant que le conteneur est trop petit pour être crédible', () => {
    expect(computeFitScale({ containerWidth: 40, containerHeight: 800, ...page })).toBeNull();
    expect(computeFitScale({ containerWidth: 800, containerHeight: 40, ...page })).toBeNull();
  });

  it('renvoie null sur une page dégénérée', () => {
    expect(
      computeFitScale({ containerWidth: 800, containerHeight: 800, pageWidth: 0, pageHeight: 595 }),
    ).toBeNull();
  });
});
