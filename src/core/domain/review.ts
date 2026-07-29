/** Une ligne du condensé d'un livre : un champ de synthèse d'une unité terminée. */
export interface SummaryLine {
  readonly unitNumber: number;
  readonly unitTitle: string | null;
  readonly fieldLabel: string;
  readonly content: string;
  readonly completedAt: string | null;
}
