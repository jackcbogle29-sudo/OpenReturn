/*
 * A partner's health insurance: Schedule K-1 (Form 1065) box 13 code M, the
 * plan fact, Form 7206 or the Form 1040 worksheet, Schedule 1 line 17 and the
 * partnership's QBI. Every amount was worked by hand before the engine ran.
 *
 * The K-1: ordinary income 60,000 after the 12,000 of premiums that the
 * partnership reports as guaranteed payments, so 72,000 of net earnings.
 * Schedule SE: 72,000 × 0.9235 = 66,492; × 12.4% = 8,245 and × 2.9% = 1,928;
 * line 12 is 10,173 and line 13, half of it, 5,087.
 */

import { describe, expect, it } from "vitest";
import {
  makeBusinessFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSelfEmployedHealthPlanFactKey,
  type BusinessFactValue,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type SelfEmployedHealthPlanFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { caralineScenario as base } from "../../../scenarios/synthetic/caraline/index.js";

const { row, evaluate } = scenarioHarness(base);
const K1_KEY = makePartnershipK1FactKey("oak");
const PLAN_KEY = makeSelfEmployedHealthPlanFactKey("oak");

const BOXES: K1Box[] = [
  { box: "1", amount: 60000 },
  { box: "4a", amount: 12000 },
  { box: "4c", amount: 12000 },
  { box: "13", code: "M", amount: 12000 },
  { box: "14", code: "A", amount: 72000 },
  { box: "14", code: "C", amount: 150000 },
];

const QBI = { w2Wages: 0, qualifiedPropertyUbia: 0, specifiedService: false };

const partner = (
  boxes: K1Box[] = BOXES,
  k1: Partial<PartnershipK1FactValue> = {},
  holding: K1HoldingFactValue = {},
): TaxFactRow[] => [
  row("k1", K1_KEY, {
    form: "1065",
    entityName: "Oak Hollow Studio LLP",
    entityEin: "00-0006514",
    partnerType: "general",
    boxes,
    section199A: { ...QBI, qualifiedBusinessIncome: 60000 },
    ...k1,
  } satisfies PartnershipK1FactValue),
  row("k1", makeK1HoldingFactKey("oak"), {
    materiallyParticipated: true,
    allInvestmentAtRisk: true,
    partnershipBasisAtStart: 50000,
    carriedLosses: {},
    ...holding,
  } satisfies K1HoldingFactValue),
];

const plan = (healthPremiums = 12000): TaxFactRow =>
  row("health_coverage", PLAN_KEY, {
    description: "The partnership's plan",
    establishedUnder: { kind: "partnership", factKey: K1_KEY },
    healthPremiums,
  } satisfies SelfEmployedHealthPlanFactValue);

/* A Schedule C business with 40,000 of net profit. */
const business = row("self_employment", makeBusinessFactKey("prints"), {
  owner: "taxpayer",
  activity: "prints",
  code: "811490",
  name: "prints",
  accountingMethod: "cash",
  materiallyParticipated: true,
  startedThisYear: false,
  paymentsRequire1099: false,
  sellsGoods: false,
  grossReceipts: 50000,
  expenses: { supplies: 10000 },
  specifiedService: false,
  w2WagesPaid: 0,
  qualifiedPropertyUbia: 0,
} satisfies BusinessFactValue);

const identity = base.facts.filter((fact) => fact.category === "identity");
const run = (facts: TaxFactRow[]) => evaluate([...identity, ...facts]);
type Run = ReturnType<typeof run>;

const schedule1 = (result: Run, line: string) => result.value("schedule-1", `1.line.${line}`);
const agi = (result: Run) => result.value("form-1040", "line.11a");

describe("a plan under a partnership", () => {
  it("one business: Schedule 1 line 17 takes the premiums, with no Form 7206", () => {
    const result = run([...partner(), plan()]);
    expect(result.files("form-7206")).toBe(false);
    expect(schedule1(result, "15")).toBe(5087);
    // The smaller of 12,000 and 72,000 − 5,087.
    expect(schedule1(result, "17")).toBe(12000);
    // 72,000 − 5,087 − 12,000.
    expect(agi(result)).toBe(54913);
  });

  it("another business too: Form 7206 lines 4 to 14 from box 14 code A", () => {
    const result = run([...partner(), business, plan()]);
    const line = (name: string) => result.value("form-7206", `0.line.${name}`);
    // 112,000 × 0.9235 = 103,432; 12,826 + 3,000 = 15,826; half is 7,913.
    expect(schedule1(result, "15")).toBe(7913);
    expect(line("4_business_net_profit")).toBe(72000);
    expect(line("5_total_net_profits")).toBe(112000);
    // 72,000 ÷ 112,000 = 0.6429; × 7,913 = 5,087.
    expect(line("7_allocated_se_tax_deduction")).toBe(5087);
    expect(line("8_profit_less_se_tax")).toBe(66913);
    expect(line("14_se_health_insurance_deduction")).toBe(12000);
  });

  it("the deduction stops at the partner's earnings from the partnership", () => {
    // A limited partner with 5,000 of guaranteed payments for services.
    const boxes: K1Box[] = [
      { box: "1", amount: 3000 },
      { box: "4a", amount: 5000 },
      { box: "4c", amount: 5000 },
      { box: "13", code: "M", amount: 5000 },
      { box: "14", code: "A", amount: 5000 },
    ];
    const holding = { materiallyParticipated: false, netIncomeSource: "none" } as const;
    const result = run([...partner(boxes, { partnerType: "limited" }, holding), plan(5000)]);
    // 5,000 × 0.9235 = 4,618; 573 + 134 = 707; half is 354; 5,000 − 354.
    expect(schedule1(result, "17")).toBe(4646);
  });

  it("no net earnings from self-employment: no deduction", () => {
    const boxes = BOXES.filter(({ box }) => box !== "14");
    const result = run([...partner(boxes), plan()]);
    expect(schedule1(result, "17")).toBe(0);
    expect(agi(result)).toBe(72000);
  });
});

describe("box 13 code M", () => {
  it("with no plan recorded: the K-1 is on the return, and line 17 waits for the plan", () => {
    const result = run(partner());
    expect(result.value("schedule-e", "1.line.41_total_income_or_loss")).toBe(72000);
    expect(result.pending.pendingFacts).toContain(PLAN_KEY);
    expect(schedule1(result, "17")).toBeUndefined();
    expect(agi(result)).toBeUndefined();
  });

  it("premiums of 0 (an employer's plan was open all year) end the wait", () => {
    const result = run([...partner(), plan(0)]);
    expect(result.pending.pendingFacts).not.toContain(PLAN_KEY);
    expect(agi(result)).toBe(72000 - 5087);
  });

  it("takes no basis from the partnership's loss (decision passThrough-7)", () => {
    const boxes: K1Box[] = [
      { box: "1", amount: -10000 },
      { box: "13", code: "M", amount: 4000 },
    ];
    const result = run([
      ...partner(boxes, { section199A: undefined }, { partnershipBasisAtStart: 10000 }),
      plan(0),
    ]);
    expect(result.value("schedule-e", "1.line.41_total_income_or_loss")).toBe(-10000);
  });
});

describe("the partnership's QBI (irs-8995-inst-2025::sec::determining-your-qualified-business::b01)", () => {
  it("takes off the premiums and the deductible part of self-employment tax", () => {
    const result = run([...partner(), plan()]);
    expect(result.value("form-8995", "0.line.1i_c")).toBe(60000 - 12000 - 5087);
  });

  it("with no health plan, takes off the deductible part of self-employment tax (decision qbi-2)", () => {
    const result = run(partner(BOXES.filter(({ code }) => code !== "M")));
    expect(result.value("form-8995", "0.line.1i_c")).toBe(60000 - 5087);
  });

  it("another business too: each takes its share by gross income", () => {
    const result = run([...partner(BOXES.filter(({ code }) => code !== "M")), business]);
    const rows = ["1i_c", "1ii_c"].map((row) => result.value("form-8995", `0.line.${row}`));
    // Line 13 is 7,913; the partnership has 150,000 of the 200,000 of gross income, the shop 50,000.
    expect(rows.sort()).toEqual([40000 - 1978, 60000 - 5935]);
  });

  it("several trades on one statement share the deductions, which come off once", () => {
    const trades = {
      section199A: { ...QBI, businessName: "Studio", qualifiedBusinessIncome: 40000 },
      moreSection199A: [{ ...QBI, businessName: "Press", qualifiedBusinessIncome: 20000 }],
    };
    const result = run([...partner(BOXES, trades), plan()]);
    // Two thirds and one third of 12,000 + 5,087.
    expect(result.value("form-8995", "0.line.1i_c")).toBe(40000 - 11391);
    expect(result.value("form-8995", "0.line.1ii_c")).toBe(20000 - 5696);
  });

  it("several trades above the income threshold: a gap, not a guess", () => {
    const trades = {
      section199A: { ...QBI, businessName: "Studio", qualifiedBusinessIncome: 200000 },
      moreSection199A: [{ ...QBI, businessName: "Press", qualifiedBusinessIncome: 100000 }],
    };
    const boxes = BOXES.map((each) => ({
      ...each,
      amount: each.box === "1" ? 300000 : each.code === "A" ? 312000 : each.amount,
    }));
    const result = run([...partner(boxes, trades), plan()]);
    const row = result.field("form-8995-a", "0.line.2_a");
    expect(row).toMatchObject({ unsupported: true });
    expect(row?.ok === false && row.reason).toContain("several trades or businesses");
  });
});
