/*
 * Form 4952 lines 4a, 4b and 5 on a whole return (law audit 4952-F1, F2, F6).
 * Line 4a is "Gross income from property held for investment ... from interest,
 * ordinary dividends (except Alaska Permanent Fund dividends), annuities, and
 * royalties. Include investment income reported to you on Schedule K-1 ... Also
 * include net investment income from an estate or a trust"
 * (irs-4952-form-2025::sec::part-ii-net-investment-income::b01). A child's
 * qualified dividends on Form 1040 line 3a can be elected
 * (irs-pub-550-2025::sec::net-investment-income::b03). The base is tcb-ca-005:
 * $330 of interest, $4,870 of qualified dividends, a $37,109 long-term gain,
 * $1,250 of investment interest, a $650 carryover and an election of $1,570.
 */

import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS,
  makeCaPassiveCarryoverKey,
  makeChildInvestmentIncomeFactKey,
  makeDependentFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeTrustK1FactKey,
  type K1Box,
} from "../../../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { tcbCa005Scenario as base } from "../../../scenarios/tcb-ca-005/index.js";

const categoryOf = (key: string) => {
  if (key.startsWith("rental.") || key.startsWith("ca_passive.")) return "rental";
  if (key.startsWith("k1.")) return "k1";
  if (key.startsWith("dependent")) return "dependents";
  return "investment_income";
};

/* The base return with each fact for a key replaced or added, and extra decisions. */
function evaluate(changes: Record<string, unknown>, decisions: Record<string, unknown> = {}) {
  const template = base.facts[0]!;
  const kept = base.facts.filter((fact) => !(fact.key in changes));
  const added: TaxFactRow[] = Object.entries(changes).map(([key, value]) => ({
    ...template,
    id: `f-${key}`,
    key,
    category: base.facts.find((fact) => fact.key === key)?.category ?? categoryOf(key),
    value,
  }));
  const extra: AIDecisionRow[] = Object.entries(decisions).map(([key, decision]) =>
    decisionRow({ userId: base.userId, taxYear: base.taxYear, key, decision, rationale: "test" }),
  );
  const result = evaluateScenario({
    filing: { id: "form-4952-income", taxYear: base.taxYear },
    facts: [...kept, ...added],
    decisions: [...base.decisions, ...extra],
    authEmail: null,
  });
  const value = (id: string) => {
    const [formId] = id.split(".");
    const each = result.forms.get(formId!)?.fields.find((field) => field.fieldId === id)?.result;
    return each?.ok ? each.value : undefined;
  };
  return { value, pending: pendingInputs(result) };
}

const line = (id: string) => `form-4952.0.line.${id}`;
const KEYS = INVESTMENT_INTEREST_KEYS;

describe("the base return (tcb-ca-005)", () => {
  it("keeps its lines", () => {
    const run = evaluate({});
    expect(run.value(line("4a_gross_investment_income"))).toBe(5200);
    expect(run.value(line("4b_qualified_dividends"))).toBe(4870);
    expect(run.value(line("5_investment_expenses"))).toBe(0);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(1900);
  });
});

const TRUST = "lin-family-trust";
const trustK1 = (boxes: K1Box[]) => ({
  form: "1041",
  entityName: "Lin Family Trust",
  entityEin: "00-0004952",
  finalK1: false,
  amendedK1: false,
  isEstate: false,
  boxes,
});

describe("4952-F1: line 4a takes a K-1's interest, dividends and trust portfolio income", () => {
  it("adds a trust's interest (box 1), dividends (box 2a, 2b qualified) and box 5", () => {
    const run = evaluate({
      [makeTrustK1FactKey(TRUST)]: trustK1([
        { box: "1", amount: 10000 },
        { box: "2a", amount: 3000 },
        { box: "2b", amount: 3000 },
        { box: "5", amount: 2000 },
      ]),
      [makeK1HoldingFactKey(TRUST)]: { owner: "taxpayer" },
      [KEYS.expensePaid]: 20000,
    });
    // 5,200 + 10,000 + 3,000 + 2,000; qualified 4,870 + 3,000.
    expect(run.value(line("4a_gross_investment_income"))).toBe(20200);
    expect(run.value(line("4b_qualified_dividends"))).toBe(7870);
    // Line 4c 12,330 plus the election of 1,570.
    expect(run.value(line("8_investment_interest_deduction"))).toBe(13900);
  });
});

/*
 * "Also include on line 4a ... net passive income from a passive activity of a
 * publicly traded partnership" (part-ii-net-investment-income::b01).
 */
describe("a publicly traded partnership's net income is investment income", () => {
  const units = (publiclyTraded: boolean, box1: number, more: K1Box[] = []) =>
    evaluate({
      [makePartnershipK1FactKey("saltgrass")]: {
        form: "1065",
        entityName: "Saltgrass Pipelines LP",
        entityEin: "00-0004953",
        partnerType: "limited",
        publiclyTraded,
        boxes: [{ box: "1", amount: box1 }, ...more],
      },
      [makeK1HoldingFactKey("saltgrass")]: {
        owner: "taxpayer",
        materiallyParticipated: false,
        netIncomeSource: "none",
        allInvestmentAtRisk: true,
        partnershipBasisAtStart: 50000,
        californiaScheduleEAdjustment: -1000,
        californiaInterestAdjustment: 0,
      },
      [makeCaPassiveCarryoverKey(makePartnershipK1FactKey("saltgrass"))]: 0,
      [KEYS.expensePaid]: 30000,
    });
  const CA_LINE_4A = "form-3526.0.line.4a_gross_investment_income";

  it("8,000 of net income: 8,000 on line 4a, and California's 7,000 on FTB 3526", () => {
    const run = units(true, 8000);
    // 5,200 of the couple's own + 8,000; line 8 takes 330 of interest + 8,000 + the election of 1,570.
    expect(run.value(line("4a_gross_investment_income"))).toBe(13200);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(9900);
    const without = units(false, 8000);
    expect(without.value(line("4a_gross_investment_income"))).toBe(5200);
    expect((run.value(CA_LINE_4A) as number) - (without.value(CA_LINE_4A) as number)).toBe(7000);
  });

  it("with a net loss adds nothing", () => {
    expect(units(true, -8000).value(line("4a_gross_investment_income"))).toBe(5200);
  });

  it("is counted once next to the investment income the K-1 states (box 20 code A)", () => {
    const line4a = (codeA: number) => {
      const interest = { box: "5", amount: 500 };
      const run = units(true, 8000, [interest, { box: "20", code: "A", amount: codeA }]);
      return [run.value(line("4a_gross_investment_income")), run.value(CA_LINE_4A)];
    };
    // 5,200 + 500 + 8,000; code A of 9,500 is 1,000 above the interest and the net income.
    const [federal, california] = line4a(9500);
    expect(federal).toBe(14700);
    // Code A of 8,500 holds nothing that line 4a does not have.
    const [federalRepeated, californiaRepeated] = line4a(8500);
    expect(federalRepeated).toBe(13700);
    expect((california as number) - (californiaRepeated as number)).toBe(1000);
  });
});

/* Schedule K-1 (Form 1041) 2025, page 2: box 14 code E, "Net investment income", "Form 4952, line 4a". */
describe("a trust's net investment income (box 14 code E) adds only what its boxes do not hold", () => {
  const trust = (netInvestmentIncome: number, boxes: K1Box[]) =>
    evaluate({
      [makeTrustK1FactKey(TRUST)]: trustK1([
        ...boxes,
        { box: "14", code: "E", amount: netInvestmentIncome },
      ]),
      // The trust's California Schedule K-1 has the federal amounts.
      [makeK1HoldingFactKey(TRUST)]: {
        owner: "taxpayer",
        californiaInterestAdjustment: 0,
        californiaDividendAdjustment: 0,
        californiaScheduleEAdjustment: 0,
      },
      [KEYS.expensePaid]: 30000,
    });
  const boxes: K1Box[] = [
    { box: "1", amount: 10000 },
    { box: "2a", amount: 3000 },
    { box: "5", amount: 2000 },
  ];
  const CA_LINE_4A = "form-3526.0.line.4a_gross_investment_income";

  it("15,900 with 15,000 in boxes 1, 2a and 5: 900 more on Form 4952 and on FTB 3526", () => {
    const run = trust(15900, boxes);
    // 5,200 of the couple's own + 15,000 + 900.
    expect(run.value(line("4a_gross_investment_income"))).toBe(21100);
    const without = trust(15000, boxes);
    expect(without.value(line("4a_gross_investment_income"))).toBe(20200);
    expect((run.value(CA_LINE_4A) as number) - (without.value(CA_LINE_4A) as number)).toBe(900);
  });

  it("14,000 takes nothing off the boxes", () => {
    expect(trust(14000, boxes).value(line("4a_gross_investment_income"))).toBe(20200);
  });

  it("leaves out the trust's gains and business income, which line 4a does not take", () => {
    const gains: K1Box[] = [
      { box: "3", amount: 2000 },
      { box: "4a", amount: 25000 },
    ];
    const without = trust(15000, [...boxes, ...gains]);
    const run = trust(42000, [...boxes, ...gains]);
    // 5,200 of the couple's own + 15,000; the gains of 27,000 are on line 4d.
    expect(run.value(line("4a_gross_investment_income"))).toBe(20200);
    expect(run.value(line("4d_net_gain_investment_property"))).toBe(
      without.value(line("4d_net_gain_investment_property")),
    );
    // 20,900 = 15,000 + 5,000 of business income + 900.
    const business = trust(20900, [...boxes, { box: "6", amount: 5000 }]);
    expect(business.value(line("4a_gross_investment_income"))).toBe(21100);
  });

  it("is on line 4a alone when the K-1 has no such box", () => {
    expect(trust(700, []).value(line("4a_gross_investment_income"))).toBe(5900);
  });
});

const ROYALTY = makeRentalFactKey("mineral-royalty");
const royalty = (royaltyActivity: string | undefined) => ({
  propertyType: "royalties",
  royaltiesReceived: 10000,
  expenses: { depreciationOrDepletion: 1000 },
  royaltyActivity,
});

describe("4952-F2: line 4a takes portfolio royalties, line 5 their Schedule E expenses", () => {
  it("adds a portfolio royalty to line 4a and its depletion to line 5", () => {
    const run = evaluate({ [ROYALTY]: royalty("portfolio"), [KEYS.expensePaid]: 20000 });
    expect(run.value(line("4a_gross_investment_income"))).toBe(15200);
    expect(run.value(line("5_investment_expenses"))).toBe(1000);
    // 15,200 − 4,870 + 1,570 − 1,000.
    expect(run.value(line("8_investment_interest_deduction"))).toBe(10900);
  });

  it("leaves out a nonpassive royalty, and waits on a royalty's activity answer", () => {
    const nonpassive = evaluate({ [ROYALTY]: royalty("nonpassive") });
    expect(nonpassive.value(line("4a_gross_investment_income"))).toBe(5200);
    const unanswered = evaluate({ [ROYALTY]: royalty(undefined) });
    expect(unanswered.value(line("4a_gross_investment_income"))).toBeUndefined();
    expect(unanswered.pending.pendingFacts).toContain(ROYALTY);
  });
});

/* A child whose only income is $5,400 of qualified dividends, reported on the parents' return. */
const CHILD = {
  [makeDependentFactKey("fred")]: {
    firstName: "Fred",
    lastName: "Doe",
    relationship: "Son",
    dob: "06/15/2019",
    monthsLivedWithYou: 12,
  },
  [makeChildInvestmentIncomeFactKey("fred")]: {
    ordinaryDividends: 5400,
    qualifiedDividends: 5400,
    estimatedTaxPaid: false,
    hadOtherIncome: false,
  },
};

describe("4952-F6: a child's qualified dividends (Form 8814 line 9) can be elected", () => {
  it("adds line 9 to lines 4a and 4b, so line 4c keeps it out and line 4g can take it", () => {
    const run = evaluate(CHILD, { "decisions.scope.must_file_8814": true });
    const line9 = run.value("form-8814.0.line.9_qualified_dividends_to_report") as number;
    expect(line9).toBeGreaterThan(0);
    expect(run.value(line("4b_qualified_dividends"))).toBe(4870 + line9);
    expect(run.value(line("4c_income_less_qualified_dividends"))).toBe(330);
  });
});
