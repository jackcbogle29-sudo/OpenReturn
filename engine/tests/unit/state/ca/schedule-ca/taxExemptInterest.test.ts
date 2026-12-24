/*
 * Schedule CA (540) line 2 column C: the federally tax-exempt interest that
 * California taxes (state/ca/schedule-ca/statedAdjustments.ts). No form names
 * the bonds' state, so the return waits for the owner's answer. The base is the
 * couple of tcb-ca-006 with one W-2 of $450,000 and no other income.
 *
 * By hand, all $20,000 from another state's bonds: taxable income 450,000 +
 * 20,000 - 11,412 = 458,588, and Form 540 line 31 is 6,403.94 + 9.3% x (458,588
 * - 145,448) = 35,526 (ca-540nr-booklet-2025::sec::schedule-x::b01, Schedule Y).
 * None of it: 6,403.94 + 9.3% x (438,588 - 145,448) = 33,666.
 */

import { describe, expect, it } from "vitest";
import {
  caCaliforniaAmountKey,
  caScheduleCaAdditionKey,
  INVESTMENT_INTEREST_KEYS,
  K1_CATEGORY,
  makeDividendFactKey,
  makeInterestFactKey,
  makeK1HoldingFactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type W2FactValue,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { makeResolverInputs } from "../../../../../src/resolverInputs.js";
import { californiaGrossInvestmentIncome } from "../../../../../src/state/ca/3526/income.js";
import { factQualification } from "../../../../../src/state/ca/540-2ez/qualification.js";
import { tcbCa006Scenario as couple } from "../../../../scenarios/tcb-ca-006/index.js";
import { malenarin, nr, run, stated, withDecisions } from "../schedule-ca-540nr/helpers.js";

const KEY = caScheduleCaAdditionKey("2b");
const LINE_2B_C = "schedule-ca.0.line.2b_additions";
const LINE_10_C = "schedule-ca.2.line.b10_additions";
const CA_AGI = "form-540.line.17_ca_agi";
const CA_TAX = "form-540.line.31_tax_amount";

const interest = (boxes: object) =>
  stated(
    makeInterestFactKey("harbor-brokerage"),
    { payerName: "Harbor Brokerage", ...boxes },
    "investment_income",
  );
const fundDividends = (box12: number) =>
  stated(
    makeDividendFactKey("municipal-fund"),
    { payerName: "Lakeshore Municipal Fund", box12 },
    "investment_income",
  );
const k1 = stated(
  makeSCorporationK1FactKey("shadar-bindery"),
  {
    form: "1120-S",
    entityName: "Shadar Bindery, Inc.",
    entityEin: "00-0072031",
    boxes: [{ box: "16", code: "A", amount: 5000 }],
  },
  K1_CATEGORY,
);
const answer = (amount: unknown) => stated(KEY, amount);

const W2 = couple.facts.find((fact) => fact.key === makeW2FactKey("starbucks"))!;
const facts = [
  ...couple.facts.filter((fact) => fact.category !== "wages"),
  { ...W2, value: { ...(W2.value as W2FactValue), box1: 450_000, box5: 450_000, box16: 450_000 } },
];
const decisions = withDecisions(couple.decisions, {
  "decisions.scope.must_file_schedule_ca": true,
});
const joint = (...rows: TaxFactRow[]) => run([...facts, ...rows], decisions);

describe("Schedule CA (540) line 2 column C asks about tax-exempt interest", () => {
  it("a couple with $450,000 of wages and $20,000 in 1099-INT box 8: the return waits", () => {
    const { value, gap, pending } = joint(interest({ box8: 20_000 }));
    expect(value("form-1040.line.2a")).toBe(20_000);
    expect(pending()).toContain(KEY);
    expect(value(LINE_2B_C)).toBeUndefined();
    expect(gap(LINE_2B_C)).toBe(false);
    expect(value(LINE_10_C)).toBeUndefined();
    expect(value(CA_AGI)).toBeUndefined();
  });

  it("all of it from another state's bonds: $1,860 more tax than with none of it", () => {
    const all = joint(interest({ box8: 20_000 }), answer(20_000));
    expect(all.pending()).not.toContain(KEY);
    expect(all.value(LINE_2B_C)).toBe(20_000);
    expect(all.value(CA_AGI)).toBe(470_000);
    expect(all.value(CA_TAX)).toBe(35_526);
    const none = joint(interest({ box8: 20_000 }), answer(0));
    expect(none.pending()).not.toContain(KEY);
    expect(none.value(LINE_2B_C)).toBeUndefined();
    expect(none.value(CA_AGI)).toBe(450_000);
    expect(none.value(CA_TAX)).toBe(33_666);
  });

  it("asks for a fund's exempt-interest dividends too; a K-1 has its own question", () => {
    expect(joint(fundDividends(8000)).pending()).toContain(KEY);
    const pending = joint(k1).pending();
    expect(pending).toContain(makeK1HoldingFactKey("shadar-bindery"));
    expect(pending).not.toContain(KEY);
  });

  it("asks again when the answer was taken back, or is under a category the line does not read", () => {
    for (const row of [answer(null), stated(KEY, 20_000, "investment_income")]) {
      const { value, pending } = joint(interest({ box8: 20_000 }), row);
      expect(pending()).toContain(KEY);
      expect(value(CA_AGI)).toBeUndefined();
    }
  });

  it("asks nothing with no tax-exempt interest left on Form 1040 line 2a", () => {
    expect(joint(interest({ box1: 900, box3: 400 })).pending()).not.toContain(KEY);
    expect(joint(interest({ box8: 700, box13: 700 })).pending()).not.toContain(KEY);
  });

  it("asks nothing with no California return", () => {
    const texas = withDecisions(decisions, { "decisions.scope.must_file_ca_540": false });
    const { pending } = run([...facts, interest({ box8: 20_000 })], texas);
    expect(pending()).not.toContain(KEY);
  });
});

describe("the other California forms that read the amount", () => {
  const incomeOf = (...rows: TaxFactRow[]) =>
    californiaGrossInvestmentIncome(makeResolverInputs({ facts: [...facts, ...rows], decisions }));

  it("FTB 3526 line 4a waits with it", () => {
    const form = interest({ box1: 900, box8: 20_000 });
    expect(incomeOf(form)).toEqual({ waitsOn: [KEY] });
    expect(incomeOf(form, answer(4000)).amount).toBe(4900);
    const paid = stated(INVESTMENT_INTEREST_KEYS.expensePaid, 3000, "investment_income");
    expect(joint(form, paid).value("form-3526.0.line.4a_gross_investment_income")).toBeUndefined();
  });

  it("Schedule CA (540NR) asks, then asks for column E of line 2b", () => {
    const own = malenarin.facts.filter(
      (fact) => fact.key !== caCaliforniaAmountKey("2b") && fact.category !== "investment_income",
    );
    const asked = run([...own, interest({ box8: 6000 })]);
    expect(asked.pending()).toContain(KEY);
    expect(asked.value(nr("0.line.2b_additions"))).toBeUndefined();
    const added = run([...own, interest({ box8: 6000 }), answer(6000)]);
    expect(added.value(nr("0.line.2b_total_ca_law"))).toBe(6000);
    expect(added.gap(nr("0.line.2b_ca_amounts"))).toBe(false);
    expect(added.pending()).toContain(caCaliforniaAmountKey("2b"));
  });

  it("Form 540 2EZ has no line for it: every kind rules the form out", () => {
    const reasonsWith = (row: TaxFactRow) =>
      factQualification(makeResolverInputs({ facts: [...facts, row], decisions }), undefined)
        .reasons;
    const base = factQualification(makeResolverInputs({ facts, decisions }), undefined).reasons;
    for (const row of [interest({ box8: 100 }), fundDividends(100), k1]) {
      expect(reasonsWith(row).length, row.key).toBe(base.length + 1);
    }
  });
});
