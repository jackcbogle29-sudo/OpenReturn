import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs, readyToFile } from "../../src";
import {
  DEPENDENT_CARE_KEYS,
  isW2FactKey,
  makeDependentCareQualifyingPersonFactKey,
  type DependentCareQualifyingPersonFactValue,
  type W2FactValue,
} from "../../src/facts";
import { ottilieScenario } from "../scenarios/synthetic/ottilie";

/*
 * Form 2441 with dependent care benefits: line 2 column (d) leaves out "any
 * benefits shown on line 28" (irs-2441-inst-2025::sec::line-2::b03), and line
 * 16 is the whole cost (::line-16::b01). Ottilie and Rafael have two children
 * and $2,200 of benefits; here their care cost less than the $6,000 limit.
 */

const MATEO = makeDependentCareQualifyingPersonFactKey("mateo-quintana");
const INES = makeDependentCareQualifyingPersonFactKey("ines-varela");
const WHOLE_COST = DEPENDENT_CARE_KEYS.expensesIncurred;
const CARRYOVER = DEPENDENT_CARE_KEYS.benefitsGracePeriodCarryover;
const FORFEITED = DEPENDENT_CARE_KEYS.benefitsForfeited;

/* Without Part III, remove the benefits and their carryover from the sample. */
function evaluate(
  mateo: number | undefined,
  ines: number | undefined,
  wholeCost?: number,
  plan?: { carryover: number; forfeited: number; box10: number },
) {
  const paid: Record<string, number | undefined> = { [MATEO]: mateo, [INES]: ines };
  return evaluateScenario({
    filing: { id: ottilieScenario.name, taxYear: ottilieScenario.taxYear },
    facts: ottilieScenario.facts.map((fact) => {
      if (wholeCost === undefined) {
        if (isW2FactKey(fact.key)) {
          return { ...fact, value: { ...(fact.value as W2FactValue), box10: 0 } };
        }
        if (fact.key === CARRYOVER || fact.key === FORFEITED) {
          return { ...fact, value: 0 };
        }
      } else if (fact.key === WHOLE_COST) {
        return { ...fact, value: wholeCost };
      } else if (plan) {
        if (fact.key === CARRYOVER) return { ...fact, value: plan.carryover };
        if (fact.key === FORFEITED) return { ...fact, value: plan.forfeited };
        if (isW2FactKey(fact.key) && (fact.value as W2FactValue).box10) {
          return { ...fact, value: { ...(fact.value as W2FactValue), box10: plan.box10 } };
        }
      }
      if (!(fact.key in paid)) return fact;
      const person = fact.value as DependentCareQualifyingPersonFactValue;
      return { ...fact, value: { ...person, expensesPaid: paid[fact.key] } };
    }),
    decisions: ottilieScenario.decisions,
    authEmail: null,
  });
}

function run(mateo: number | undefined, ines: number | undefined, wholeCost?: number) {
  const result = evaluate(mateo, ines, wholeCost);
  const value = (fieldId: string) => {
    const form = result.forms.get(fieldId.split(".")[0]!);
    const found = form?.fields.find((entry) => entry.fieldId === fieldId);
    return found?.result.ok ? found.result.value : undefined;
  };
  return {
    pending: pendingInputs(result).pendingFacts,
    credit: value("form-2441.0.line.11_dependent_care_credit"),
    californiaCredit: value("form-3506.0.line.12_child_dependent_care_credit"),
  };
}

const ASKED_AGAIN = {
  pending: [FORFEITED, CARRYOVER, WHOLE_COST, INES, MATEO],
  credit: undefined,
  californiaCredit: undefined,
};

describe("care costs and the dependent care benefits that paid part of them", () => {
  it("takes $5,000 of care, $2,800 of it not paid by the plan", () => {
    expect(run(2300, 500, 5000)).toEqual({ pending: [], credit: 560, californiaCredit: 190 });
  });

  it("asks again when the children's costs still hold the benefits, and gives no credit for them", () => {
    expect(run(3000, 2000, 5000)).toEqual(ASKED_AGAIN);
  });

  it("asks again when the whole cost leaves the benefits out, which would tax them", () => {
    // $3,000 of care: line 16 says $800, the part the plan did not pay.
    expect(run(300, 500, 800)).toEqual(ASKED_AGAIN);
    expect(run(300, 500, 3000)).toMatchObject({ pending: [], credit: 160 });
  });

  it("allows rounded answers but holds both credits for an excess beyond rounding", () => {
    // $1,150.50 + $1,650.50 + $2,200 = $5,001. The rounded rows total $2,802.
    expect(run(1151, 1651, 5001)).toEqual({ pending: [], credit: 560, californiaCredit: 190 });
    // Rounding the carryover and forfeiture can explain another 99 cents.
    expect(run(2803, 0, 5002)).toMatchObject({ pending: [], credit: 561 });
    expect(run(2803, 0, 5001)).toEqual(ASKED_AGAIN);
    expect(run(2304, 500, 5002)).toMatchObject({ pending: [], credit: 561 });
    expect(run(2304, 500, 5001)).toEqual(ASKED_AGAIN);
    // At exact cents the costs reconcile. Printed $2,303 + $500 at 20% gives $561, then 34% gives $191.
    expect(run(2302.5, 499.5, 5002)).toEqual({ pending: [], credit: 561, californiaCredit: 191 });
  });

  it("carries the sum of the printed line 2 amounts through lines 30, 31 and 3", () => {
    const result = evaluate(1000.5, 1000.5, 4201);
    expect(pendingInputs(result).pendingFacts).toEqual([]);
    const fields = result.forms.get("form-2441")!.fields;
    const printed = fields.map(({ fieldId, result }) => [fieldId, result.ok && result.value]);
    expect(Object.fromEntries(printed)).toMatchObject({
      "form-2441.0.line.2_row_1_expenses": 1001,
      "form-2441.0.line.2_row_2_expenses": 1001,
      "form-2441.1.line.30_line_2_col_d_total": 2002,
      "form-2441.1.line.31_smaller_line_29_30": 2002,
      "form-2441.0.line.3_qualified_expenses_total": 2002,
    });
  });

  it("asks once for each missing cost even before any positive payment is known", () => {
    expect(run(undefined, undefined, 5000)).toMatchObject({
      pending: [INES, MATEO],
      credit: undefined,
    });
    expect(run(0, undefined, 5000)).toMatchObject({ pending: [INES], credit: undefined });
    expect(run(0, 0, 5000)).toMatchObject({ pending: [], credit: undefined });
  });

  it("waits for listed persons' costs even without benefits to trigger Part III", () => {
    expect(run(undefined, undefined)).toMatchObject({ pending: [INES, MATEO], credit: undefined });
    expect(run(2300, undefined)).toMatchObject({ pending: [INES], credit: undefined });
    expect(run(2300, 0)).toMatchObject({ pending: [], credit: 460 });
  });

  it("asks for missing net care costs but accepts an explicit zero", () => {
    expect(run(2300, undefined, 5000)).toMatchObject({ pending: [INES], credit: undefined });
    expect(run(2300, 0, 5000)).toMatchObject({ pending: [], credit: 460 });
  });

  it("asks nothing when part of the cost was not paid in 2025", () => {
    expect(run(2000, 500, 5000)).toMatchObject({ pending: [], credit: 500 });
  });
});

describe("Form 2441 line 30: the least paid and used versus the most incurred", () => {
  it.each([
    // Two net payments, W-2 box 10, carryover, forfeited, whole cost, expected federal credit.
    [4300, 3000, 2000, 300, 100, 9498, 760],
    [4300, 3000, 2000, 300, 100, 9497, undefined],
    [1501, 0, 2000, 501, 0, 4001, 300],
    [1501, 0, 2000, 501, 0, 4000, undefined],
    [1000.25, 499.75, 2000, 501, 0, 4000.5, 300],
    [1000.25, 499.75, 2000, 501, 0, 4000.49, undefined],
    [1000.25, 499.75, 2000, 0, 100, 3399.51, 300],
    [1000.25, 499.75, 2000, 0, 100, 3399.5, undefined],
    [1000.25, 499.75, 2000, 0, 0, 3499.7, undefined],
    [1000.25, 499.75, 2000, 0, 0.3, 3499.7, 300],
    [1000, 500, 2000, 0, 0, 2900, undefined],
    [1000, 500, 2000, 0, 600, 2900, 300],
    [1000.25, 499.75, 2000.01, 500.5, 100.49, 3900.02, 300],
    [1000.25, 499.75, 2000.01, 500.5, 100.49, 3900.01, undefined],
  ] as const)(
    "%s + %s paid, %s + %s − %s benefits, %s incurred",
    (mateo, ines, box10, carryover, forfeited, cost, credit) => {
      const result = evaluate(mateo, ines, cost, { box10, carryover, forfeited });
      const pending = pendingInputs(result);
      const fields = result.forms.get("form-2441")!.fields;
      const line30 = fields.find(
        (field) => field.fieldId === "form-2441.1.line.30_line_2_col_d_total",
      )!;
      const line11 = fields.find(
        (field) => field.fieldId === "form-2441.0.line.11_dependent_care_credit",
      )!;
      expect(pending.pendingFacts).toEqual(credit === undefined ? ASKED_AGAIN.pending : []);
      expect(readyToFile(pending)).toBe(credit !== undefined);
      expect(line30.result.ok).toBe(credit !== undefined);
      expect(line11.result.ok ? line11.result.value : undefined).toBe(credit);
    },
  );
});
