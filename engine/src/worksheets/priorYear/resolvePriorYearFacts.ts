/*
 * Pure preprocessing pass inside evaluateScenario(): turns raw `prior_year_return.*`
 * facts (extracted from last year's return PDF) into the existing 2025 engine
 * fact keys via deterministic worksheets.
 *
 * Explicit 2025 facts always win; carryover keys that trigger a 2025 form's
 * `mustFile` resolver are emitted only when > 0 / applicable; mutable 2025
 * facts (address, filing status, dependents, occupation) stay on
 * `prior_year_return.form_1040` for Cade to confirm via the workpaper.
 */

import {
  isLeftToCpa,
  JOINT_SPLIT_ITEM_ID,
  PRIOR_YEAR_KEYS,
  PRIOR_YEAR_RETURN_KEYS,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
  type PriorYearScheduleAFactValue,
  type TaxFactRow,
} from "../../facts/index.js";
import { amountInWords } from "./carriedAmounts.js";
import { emit, type DerivedPriorYearFact, type EmitContext } from "./emitContext.js";
import { filersChange, filersOf, isAnotherPersons, type ThisYearsFilers } from "./filers.js";
import { resolveCalifornia } from "./resolveCalifornia.js";
import {
  resolveFederalAmt,
  resolveFederalCarryovers,
  resolveFederalCore,
  resolveStateRefundBaseline,
} from "./resolveFederal.js";

export type { DerivedPriorYearFact } from "./emitContext.js";

export interface ResolvedPriorYearFacts {
  /** Input facts plus newly derived prior-year facts (explicit facts win). */
  facts: TaxFactRow[];
  /** Only the derived rows added by this pass, for auditability and the workpaper. */
  derived: DerivedPriorYearFact[];
  /** A joint return's amounts with no stated share for this filer. */
  unstated: DerivedPriorYearFact[];
  /** Those of them that this return waits for: each is a pending fact, unless the taxpayer was asked and gave no share. */
  toDivide: DerivedPriorYearFact[];
  warnings: string[];
}

/* Why this filer's share of each amount is missing, for the workpaper. */
function divisionWarnings(
  unstated: readonly DerivedPriorYearFact[],
  read: readonly DerivedPriorYearFact[],
  toDivide: readonly DerivedPriorYearFact[],
): string[] {
  const named = (amounts: readonly DerivedPriorYearFact[]) => amounts.map(amountInWords).join(", ");
  /* The 2024 tax is no carryover: once this return does not read it, nothing does. */
  const forLater = unstated.filter(
    (amount) => !read.includes(amount) && amount.key !== PRIOR_YEAR_KEYS.federalTax,
  );
  const leftToCpa = read.filter((amount) => !toDivide.includes(amount));
  const lead = "Last year's return was joint, and one of the two is not on this one. ";
  return [
    ...(toDivide.length > 0
      ? [`${lead}This return waits for this filer's share of each amount: ${named(toDivide)}.`]
      : []),
    ...(leftToCpa.length > 0
      ? [
          `${lead}The taxpayer gave no share of these amounts, so a CPA must divide them: ${named(leftToCpa)}.`,
        ]
      : []),
    ...(forLater.length > 0
      ? [
          `${lead}No form of this return uses these amounts, so this filer's share is not asked; divide them before a later return does: ${named(forLater)}.`,
        ]
      : []),
  ];
}

/* Why nothing of the return on file is used: it is somebody else's, or another year's. */
function whyNotUsed(
  lastTaxYear: number,
  last: { returnYear: number } | undefined,
  isOthers: boolean,
): string | undefined {
  if (!isOthers && (last?.returnYear ?? lastTaxYear) === lastTaxYear) return undefined;
  const whose = isOthers ? "another person" : `${last?.returnYear}, not for ${lastTaxYear}`;
  return `The return on file is for ${whose}, so nothing of it is used.`;
}

/* The facts with each share as the forms read it, less one that they cannot read. */
const asRead = (facts: readonly TaxFactRow[], restated: ReadonlyMap<string, unknown>) =>
  facts.flatMap((fact) => {
    if (!restated.has(fact.key)) return [fact];
    const value = restated.get(fact.key);
    return value === undefined ? [] : [{ ...fact, value }];
  });

/*
 * Input facts are already superseded (one row per key). `now` is this year's filers;
 * while the filing status is undecided the amounts are used whole.
 *
 * DECISION (2026-12-22, by the author, priorYear-1): last year's return was joint and
 * this year's is not, or is joint with another spouse (filers.ts). An amount that one of
 * the spouses carries stays off this return until this filer's share is stated: each
 * that a form of this return reads (amountsRead.ts) is a pending fact, and a stated 0
 * counts.
 * Every text divides by figures of each spouse that a joint return does not print. A
 * capital loss "can be deducted only on the return of the spouse who actually had the
 * loss" (irs-1040sd-inst-2025::sec::capital-loss-carryover-worksheet-lines-6-and-14::b01);
 * an applied overpayment is divided "in any way you choose as long as you both agree"
 * (irs-1040-inst-2025::sec::line-26::b01); the 2024 tax of Form 2210 line 8 is "your
 * share of the tax on the joint return" (irs-2210-inst-2025::sec::line-19::b03). Used
 * whole, the amount is wrong for one spouse; left out with nothing pending, it is lost.
 *
 * A qualifying surviving spouse files no separate return ("single, head of household, or
 * married filing separately", irs-pub-505-2025::sec::married-taxpayers::b02), and nobody
 * else can claim the payment: it and the 2024 tax stay whole. The carryovers still wait,
 * because the deceased spouse's end with the joint return
 * (irs-pub-550-2025::sec::capital-losses::b07; 26 CFR 1.170A-10(d)(4)(iii)).
 *
 * The year-over-year check asks for the shares. A taxpayer who answers with none ("not
 * sure", "none is mine") does not lock the return: it goes on without the amounts that
 * the question named, and the workpaper names them for the CPA. An amount that a later
 * document brings is asked then. Only the 2024 tax is used whole after such an answer,
 * because Form 2210 needs one: the penalty can come out too high, never too low.
 */
export function resolvePriorYearFacts(
  facts: TaxFactRow[],
  now: ThisYearsFilers = {},
): ResolvedPriorYearFacts {
  const byKey = new Map<string, TaxFactRow>(facts.map((fact) => [fact.key, fact]));
  const anchor = facts.find((fact) => fact.key.startsWith("prior_year_return."));
  if (!anchor) return { facts, derived: [], unstated: [], toDivide: [], warnings: [] };

  const form1040 = byKey.get(PRIOR_YEAR_RETURN_KEYS.form1040)?.value as
    PriorYearForm1040FactValue | undefined;
  const form540 = byKey.get(PRIOR_YEAR_RETURN_KEYS.form540)?.value as
    PriorYearForm540FactValue | undefined;
  const schedA = byKey.get(PRIOR_YEAR_RETURN_KEYS.scheduleA)?.value as
    PriorYearScheduleAFactValue | undefined;

  const fact = (key: string) => byKey.get(key)?.value;
  const isOthers = isAnotherPersons(form1040, now, fact);
  const whyNot = whyNotUsed(anchor.taxYear - 1, form1040 ?? form540, isOthers);
  if (whyNot) return { facts, derived: [], unstated: [], toDivide: [], warnings: [whyNot] };

  const ctx: EmitContext = {
    existingKeys: new Set(facts.map((fact) => fact.key)),
    stated: byKey,
    restated: new Map(),
    template: { userId: anchor.userId, taxYear: anchor.taxYear, createdAt: anchor.createdAt },
    derived: [],
    rows: [],
    warnings: [],
    filers: filersOf(form1040, now),
    unstated: [],
  };

  if (form1040) resolveFederalCore(ctx, byKey, form1040);
  resolveStateRefundBaseline(ctx, form1040, schedA);
  resolveFederalCarryovers(ctx, byKey, form1040);
  resolveFederalAmt(ctx, byKey, form1040);
  /* The California return has its own status: registered domestic partners file it jointly. */
  const californiaLast = form540?.filingStatus ?? form1040?.filingStatus;
  const filers =
    ctx.filers === "remarried"
      ? ctx.filers
      : filersChange(californiaLast, now.californiaFilingStatus);
  resolveCalifornia({ ...ctx, filers }, byKey);

  const { rows, derived, unstated } = ctx;
  const isLeft = ({ key }: DerivedPriorYearFact) => isLeftToCpa(fact, JOINT_SPLIT_ITEM_ID, key);
  const tax = unstated.find(({ key }) => key === PRIOR_YEAR_KEYS.federalTax);
  if (tax && isLeft(tax)) emit(ctx, tax.category, tax.key, tax.value, tax.sourceNote);
  const read = unstated.filter(({ key }) => !now.jointAmountsNotRead?.includes(key));
  const toDivide = read.filter((amount) => !isLeft(amount));
  return {
    facts: rows.length + ctx.restated.size > 0 ? [...asRead(facts, ctx.restated), ...rows] : facts,
    derived,
    unstated,
    toDivide,
    warnings: [...ctx.warnings, ...divisionWarnings(unstated, read, toDivide)],
  };
}
