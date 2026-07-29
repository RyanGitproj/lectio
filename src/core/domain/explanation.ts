/**
 * Explication produite par le tuteur. Distincte d'une Note par le type autant
 * que par la table : rien ne peut convertir l'une en l'autre.
 */
export interface Explanation {
  readonly id: string;
  readonly question: string;
  readonly excerpt: string | null;
  readonly answer: string;
  readonly page: number | null;
  readonly createdAt: string;
}
