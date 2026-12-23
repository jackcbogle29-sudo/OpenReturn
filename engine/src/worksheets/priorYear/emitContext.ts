/* Shared emitters for prior-year fact derivation: explicit 2025 facts always win. */

import type { TaxFactRow } from "../../facts/index.js";
import { roundDollars } from "../../money.js";

export interface DerivedPriorYearFact {
  key: string;
  category: string;
  value: unknown;
  sourceNote: string;
}

/*
 * How last year's filers became this year's (DECISION priorYear-1). "separated": a joint
 * return, then a single, head of household or separate one. "widowed": then a qualifying
 * surviving spouse's. "joined": a return of one of the two, then a joint one.
 */
export type FilersChange = "none" | "separated" | "widowed" | "joined";

export interface EmitContext {
  existingKeys: Set<string>;
  template: Pick<TaxFactRow, "userId" | "taxYear" | "createdAt">;
  derived: DerivedPriorYearFact[];
  rows: TaxFactRow[];
  warnings: string[];
  filers: FilersChange;
  /* The amounts one of the two spouses carries, each waiting for this filer's share. */
  toDivide: DerivedPriorYearFact[];
}

export function emit(
  ctx: EmitContext,
  category: string,
  key: string,
  value: unknown,
  sourceNote: string,
): void {
  if (value === undefined || ctx.existingKeys.has(key)) return;
  ctx.existingKeys.add(key);
  ctx.derived.push({ key, category, value, sourceNote });
  ctx.rows.push({
    id: `prior-year-derived-${key}`,
    userId: ctx.template.userId,
    taxYear: ctx.template.taxYear,
    category,
    key,
    value,
    sourceNote,
    createdAt: ctx.template.createdAt,
  });
}

/* Last year's return was joint and this year's is not: each spouse keeps what is their own. */
export const isSplit = (filers: FilersChange): boolean =>
  filers === "separated" || filers === "widowed";

/*
 * An amount that belongs to a person (a carryover, a payment), not a fact about
 * last year's return. When the two divide it, it waits for this filer's share.
 */
export function emitShare(
  ctx: EmitContext,
  category: string,
  key: string,
  value: unknown,
  sourceNote: string,
  isDivided = isSplit(ctx.filers),
): void {
  if (!isDivided) return emit(ctx, category, key, value, sourceNote);
  if (value === undefined || ctx.existingKeys.has(key)) return;
  ctx.toDivide.push({ key, category, value, sourceNote });
}

export function emitPositive(
  ctx: EmitContext,
  category: string,
  key: string,
  amount: number | undefined,
  sourceNote: string,
  isDivided = isSplit(ctx.filers),
): void {
  if (amount !== undefined && amount > 0) {
    emitShare(ctx, category, key, roundDollars(amount), sourceNote, isDivided);
  }
}
