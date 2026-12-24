/*
 * An interest in a partnership sold on a California return: the gain takes "the cost or
 * adjusted basis of the asset for California purposes"
 * (ca-540-sched-d-inst-2025::sec::line-1::b02), which moves with California's own
 * amounts of every year. The base is the synthetic mat couple ($210,420 of their own
 * income), moved to California. Every amount was worked by hand, in the comments.
 */

import { describe, expect, it } from "vitest";
import {
  californiaBasisKeyOf,
  K1_CATEGORY,
  K1_INTEREST_ACCOUNT,
  makeCaPassiveCarryoverKey,
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeTradeFactKey,
  type TradeFactValue,
} from "../../../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { matScenario as base } from "../../../scenarios/synthetic/mat/index.js";

const fact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});
const decision = (key: string, value: unknown): AIDecisionRow =>
  decisionRow({
    userId: base.userId,
    taxYear: base.taxYear,
    key,
    decision: value,
    rationale: "test",
  });

const K1_KEY = makePartnershipK1FactKey("birch");
const HOLDING_KEY = makeK1HoldingFactKey("birch");

/*
 * Basis 19,000 on January 1 and 1,000 of box 1: 20,000 at the sale, sold for 30,000.
 * California counts 8,000 more of income this year. `debts`: the partner's share of the
 * debts in the basis of January 1; the K-1 prints the 0 that is left after the sale.
 */
function sell(
  account: string,
  trade: Partial<TradeFactValue>,
  californiaBasis?: number,
  debts = 0,
) {
  const saleKey = makeTradeFactKey(account, "birch-1");
  return [
    fact(K1_CATEGORY, K1_KEY, {
      form: "1065",
      entityName: "Birch Street Partners LP",
      entityEin: "00-0008403",
      partnerType: "limited",
      finalK1: true,
      boxes: [{ box: "1", amount: 1000 }],
      ...(debts > 0 && {
        liabilitiesAtStart: { nonrecourse: debts },
        liabilitiesAtEnd: { nonrecourse: 0 },
      }),
    }),
    fact(K1_CATEGORY, HOLDING_KEY, {
      owner: "taxpayer",
      materiallyParticipated: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 19000 + debts,
      disposedOfEntirely: true,
      gainOnDisposition: 10000,
      dispositionSaleKeys: [saleKey],
      californiaScheduleEAdjustment: 8000,
    }),
    fact("rental", makeCaPassiveCarryoverKey(K1_KEY), 0),
    fact("investment_income", saleKey, {
      tradeId: "birch-1",
      description: "Interest in Birch Street Partners LP",
      dateAcquired: "05/01/2018",
      dateSold: "10/01/2025",
      proceeds: 30000,
      costBasis: 20000,
      noShareCount: true,
      ...trade,
    }),
    ...(californiaBasis === undefined
      ? []
      : [fact("capital_gains", californiaBasisKeyOf(saleKey), californiaBasis)]),
  ];
}

const RESIDENT = {
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
  "decisions.scope.must_file_540nr": false,
};
const NONRESIDENT = {
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.ca_residency": "non_resident",
  "decisions.scope.must_file_540nr": true,
};

function evaluate(facts: TaxFactRow[], residency: Record<string, unknown> = RESIDENT) {
  const decisions = {
    ...residency,
    "decisions.scope.has_reportable_sales": true,
    [makeForm8949BoxDecisionKey("birch-1")]: "partII.boxF",
  };
  const result = evaluateScenario({
    filing: { id: "k1-sale-california", taxYear: base.taxYear },
    facts: [...base.facts.filter((row) => row.category !== K1_CATEGORY), ...facts],
    decisions: [
      ...base.decisions.filter((row) => !(row.decisionKey in decisions)),
      ...Object.entries(decisions).map(([key, value]) => decision(key, value)),
    ],
  });
  const value = (fieldId: string) => {
    const form = result.forms.get(fieldId.split(".")[0]!);
    const field = form?.fields.find((entry) => entry.fieldId === fieldId)?.result;
    return field?.ok === true ? field.value : undefined;
  };
  const pendingFacts = pendingInputs(result).pendingFacts;
  return {
    value,
    pendingFacts,
    federalAgi: value("form-1040.line.11a"),
    californiaAgi: value("form-540.line.17_ca_agi"),
    files: (formId: string) => result.filingInfo.mustFile?.[formId]?.value === true,
    questions: k1OpenQuestions({ ...result, pendingFacts }).flatMap((each) => each.questions),
  };
}

const OWN_KEY = californiaBasisKeyOf(makeTradeFactKey(K1_INTEREST_ACCOUNT, "birch-1"));

describe("the California basis of an interest sold", () => {
  it("is asked for, with what this year alone makes of it", () => {
    const run = evaluate(sell(K1_INTEREST_ACCOUNT, {}));
    expect(run.federalAgi).toBe(221420);
    expect(run.pendingFacts).toContain(OWN_KEY);
    expect(run.californiaAgi).toBeUndefined();
    const question = run.questions.find(({ factKey }) => factKey === OWN_KEY);
    // 20,000 and this year's 8,000.
    expect(question?.question).toMatch(/\$20,000.*\$28,000/);
  });

  it("is asked for with the partnership's debts in it, or without them, as the price is", () => {
    const questionOf = (account: string, trade: Partial<TradeFactValue>) =>
      evaluate(sell(account, trade, undefined, 10000)).questions.find(
        ({ factKey }) => factKey === californiaBasisKeyOf(makeTradeFactKey(account, "birch-1")),
      )?.question;
    const withDebts = { proceeds: 40000, costBasis: 30000 };
    expect(questionOf(K1_INTEREST_ACCOUNT, withDebts)).toMatch(
      /Give it with your \$10,000 share of .* in it.* The federal basis is \$30,000\. .*\$38,000/,
    );
    // The broker's price is the 30,000 of money.
    expect(questionOf("harbor-brokerage", {})).toMatch(
      /Give it without your \$10,000 share of .* The federal basis is \$20,000\. .*\$28,000/,
    );
  });

  it("gives California's own gain", () => {
    // Earlier years counted 1,500 less: 26,500, a gain of 3,500. 210,420 + 9,000 + 3,500.
    const run = evaluate(sell(K1_INTEREST_ACCOUNT, {}, 26500));
    expect(run.pendingFacts).not.toContain(OWN_KEY);
    expect(run.californiaAgi).toBe(222920);
    // The federal basis is an answer too, and files no Schedule D (540): 210,420 + 9,000 + 10,000.
    const same = evaluate(sell(K1_INTEREST_ACCOUNT, {}, 20000));
    expect(same.californiaAgi).toBe(229420);
    expect(same.files("schedule-d-ca")).toBe(false);
  });

  it("takes the place of a broker's corrected basis", () => {
    // Form 1099-B shows 45,000; code B takes 25,000 off.
    const corrected = { costBasis: 45000, adjustmentCode: "B", adjustmentAmount: 25000 };
    expect(evaluate(sell("harbor-brokerage", corrected, 26500)).californiaAgi).toBe(222920);
    const same = evaluate(sell("harbor-brokerage", corrected, 20000));
    expect(same.californiaAgi).toBe(229420);
    expect(same.files("schedule-d-ca")).toBe(false);
  });

  it("is asked on Schedule D (540NR) too", () => {
    const run = evaluate(sell(K1_INTEREST_ACCOUNT, {}), NONRESIDENT);
    expect(run.pendingFacts).toContain(OWN_KEY);
    const stated = evaluate(sell(K1_INTEREST_ACCOUNT, {}, 26500), NONRESIDENT);
    expect(stated.pendingFacts).not.toContain(OWN_KEY);
    expect(stated.value("schedule-d-540nr.0.line.4")).toBe(3500);
  });
});
