import { describe, expect, it } from 'vitest';
import { toFieldKey } from './slug';

describe('toFieldKey', () => {
  it('normalise accents, majuscules et espaces', () => {
    expect(toFieldKey('Exemple historique')).toBe('exemple_historique');
    expect(toFieldKey('Défense & réfutation')).toBe('defense_refutation');
  });

  it('supprime les séparateurs en tête et en queue', () => {
    expect(toFieldKey('  (idées clés)  ')).toBe('idees_cles');
  });

  it('préfixe quand le libellé ne commence pas par une lettre', () => {
    expect(toFieldKey('48 lois')).toBe('champ_48_lois');
  });

  it('respecte la contrainte de longueur de la base (49 caractères)', () => {
    const key = toFieldKey('a'.repeat(80));
    expect(key.length).toBeLessThanOrEqual(49);
    expect(key).toMatch(/^[a-z][a-z0-9_]{0,48}$/);
  });
});
