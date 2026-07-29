/**
 * Identifiants nominaux. Empêche de passer un BookId là où un UnitId est
 * attendu : les deux sont des uuid, le compilateur ne les distinguerait pas.
 */
declare const brand: unique symbol;
type Brand<T, B> = T & { readonly [brand]: B };

export type BookId = Brand<string, 'BookId'>;
export type UnitId = Brand<string, 'UnitId'>;
export type TemplateId = Brand<string, 'TemplateId'>;
export type FieldId = Brand<string, 'FieldId'>;
export type UserId = Brand<string, 'UserId'>;

export const asBookId = (v: string): BookId => v as BookId;
export const asUnitId = (v: string): UnitId => v as UnitId;
export const asTemplateId = (v: string): TemplateId => v as TemplateId;
export const asUserId = (v: string): UserId => v as UserId;
