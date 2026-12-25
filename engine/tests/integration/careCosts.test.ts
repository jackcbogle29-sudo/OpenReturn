import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src";
import {
  DEPENDENT_CARE_KEYS,
  makeDependentCareQualifyingPersonFactKey,
  type DependentCareQualifyingPersonFactValue,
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

function run(mateo: number, ines: number | undefined, wholeCost: number) {
  const paid: Record<string, number | undefined> = { [MATEO]: mateo, [INES]: ines };
  const result = evaluateScenario({
    filing: { id: ottilieScenario.name, taxYear: ottilieScenario.taxYear },
    facts: ottilieScenario.facts.map((fact) => {
      if (fact.key === WHOLE_COST) return { ...fact, value: wholeCost };
      if (!(fact.key in paid)) return fact;
      const person = fact.value as DependentCareQualifyingPersonFactValue;
      return { ...fact, value: { ...person, expensesPaid: paid[fact.key] } };
    }),
    decisions: ottilieScenario.decisions,
    authEmail: null,
  });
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
  pending: [WHOLE_COST, INES, MATEO],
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

  it("holds both credits for a $1 overlap and takes the exact amounts after correction", () => {
    // $5,002 less $2,200 leaves $2,802. At 20%, $560.40 rounds to $560.
    expect(run(2303, 500, 5002)).toEqual(ASKED_AGAIN);
    expect(run(2302.5, 499.5, 5002)).toEqual({ pending: [], credit: 560, californiaCredit: 190 });
  });

  it("asks for missing net care costs but accepts an explicit zero", () => {
    expect(run(2300, undefined, 5000)).toMatchObject({ pending: [INES], credit: undefined });
    expect(run(2300, 0, 5000)).toMatchObject({ pending: [], credit: 460 });
  });

  it("asks nothing when part of the cost was not paid in 2025", () => {
    expect(run(2000, 500, 5000)).toMatchObject({ pending: [], credit: 500 });
  });
});
