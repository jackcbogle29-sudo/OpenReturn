/*
 * Schedule CA (540NR) column E on a whole return: the lines the instructions
 * figure are not asked of a nonresident, and are asked of a part-year
 * resident. The synthetic malenarin scenario (a nonresident all year) is the base.
 */

import { describe, expect, it } from "vitest";
import {
  CA_RESIDENCY_FACT_KEYS,
  caCaliforniaAmountKey,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type CaResidencyFactValue,
} from "../../../../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../../src/index.js";
import { malenarinScenario as base } from "../../../../scenarios/synthetic/malenarin/index.js";
import { stated, withDecisions, withFacts } from "./helpers.js";

const PART_YEAR: CaResidencyFactValue = {
  residency: "part_year_resident",
  domicileState: "OR",
  becameNonresident: { state: "OR", date: "06/30/2025" },
  daysInCalifornia: 181,
  ownedCaliforniaProperty: false,
};

function evaluate(facts: TaxFactRow[], decisions: AIDecisionRow[] = base.decisions) {
  const scenario = evaluateScenario({
    filing: { id: base.name, taxYear: base.taxYear },
    facts,
    decisions,
    authEmail: null,
  });
  const field = (formId: string, fieldId: string) => {
    const result = scenario.forms.get(formId)?.fields.find((row) => row.fieldId === fieldId)
      ?.result as { ok: boolean; value?: unknown; unsupported?: boolean } | undefined;
    if (!result) return "none";
    if (result.ok) return result.value;
    return result.unsupported ? "gap" : "blank";
  };
  const { pendingFacts } = pendingInputs(scenario);
  return { field, pendingFacts };
}

const asPartYear = () => {
  const facts = base.facts.map((fact) =>
    fact.key === CA_RESIDENCY_FACT_KEYS.taxpayer ? { ...fact, value: PART_YEAR } : fact,
  );
  const decisions = base.decisions.map((row) =>
    row.decisionKey === "decisions.scope.ca_residency" ? { ...row, decision: "part_year" } : row,
  );
  return evaluate(facts, decisions);
};

describe("Schedule CA (540NR) figured column E on a return", () => {
  it("a nonresident all year: nothing pending, and Form 540NR line 32 takes line 27 column E", () => {
    const { field, pendingFacts } = evaluate(base.facts);
    expect(pendingFacts).toEqual([]);
    expect(field("schedule-ca-540nr", "schedule-ca-540nr.0.line.5b_ca_amounts")).toBe(0);
    expect(field("schedule-ca-540nr", "schedule-ca-540nr.2.line.c19a_ca_amounts")).toBe(2_891);
    expect(field("form-540nr", "form-540nr.1.line.32_ca_agi")).toBe(10_659);
  });

  it("a part-year resident: lines 5b and 18 are asked, line 19a is a gap until stated", () => {
    const { field, pendingFacts } = asPartYear();
    expect(pendingFacts).toEqual(
      expect.arrayContaining([caCaliforniaAmountKey("5b"), caCaliforniaAmountKey("c18")]),
    );
    expect(field("schedule-ca-540nr", "schedule-ca-540nr.2.line.c19a_ca_amounts")).toBe("gap");
    // The self-employment ratio does not depend on residency.
    expect(field("schedule-ca-540nr", "schedule-ca-540nr.2.line.c16_ca_amounts")).toBe(2_000);
  });

  it("line 15 is never asked: the ratio figures it", () => {
    const { pendingFacts } = asPartYear();
    expect(pendingFacts).not.toContain(caCaliforniaAmountKey("c15"));
  });
});

describe("a nonresident's wash sale (code W)", () => {
  it("is in the Schedule D (540NR) basis, and Form 540NR prints its tax", () => {
    const washSale = {
      tradeId: "w1",
      description: "EXAMPLE INC",
      quantity: 10,
      dateAcquired: "01/02/25",
      dateSold: "03/03/25",
      proceeds: 9000,
      costBasis: 10000,
      adjustmentCode: "W",
      adjustmentAmount: 400,
    };
    const facts = withFacts(base.facts, [
      stated(makeTradeFactKey("summit", "w1"), washSale, "investment_income"),
      stated(caCaliforniaAmountKey("7a"), 0),
    ]);
    const decisions = withDecisions(base.decisions, {
      [makeForm8949BoxDecisionKey("w1")]: "partI.boxA",
      "decisions.scope.has_reportable_sales": true,
    });
    const { field } = evaluate(facts, decisions);
    /* $9,000 less ($10,000 − $400), as on the federal return. */
    expect(field("form-1040", "form-1040.line.7a")).toBe(-600);
    expect(field("schedule-d-540nr", "schedule-d-540nr.0.line.8")).toBe(-600);
    expect(field("form-540nr", "form-540nr.2.line.74_total_tax")).toEqual(expect.any(Number));
  });
});
