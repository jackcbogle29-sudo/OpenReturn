/* After a marriage, Form 2210 needs the 2024 tax and income of both spouses. One return on file never locks the draft. */

import { describe, expect, it } from "vitest";
import {
  evaluateScenario,
  pendingInputs,
  priorYearWorkpaper,
  readyToFile,
  yearOverYear,
} from "../../../src";
import {
  ESTIMATED_TAX_KEYS,
  JOINT_SPLIT_ITEM_ID,
  NEW_SPOUSE_ITEM_ID,
  PRIOR_YEAR_KEYS,
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  type TaxFactRow,
} from "../../../src/facts";
import {
  base2025Decisions,
  base2025Facts,
  fieldValue,
  FILING,
  makeDecision,
  makeFact,
} from "../../helpers/priorYearFiler";
import { notSure } from "../../helpers/twoYears";

const XAVIER = { firstName: "Xavier", ssn: "400-00-0301" };
const LINES = { line11: 140_000, line22: 20_000, line24: 20_000 };
const lastYear = (rest: object = {}) =>
  makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, {
    returnYear: 2024,
    filingStatus: "single",
    taxpayer: XAVIER,
    lines: LINES,
    ...rest,
  });
const WAIVER = makeFact("other", ESTIMATED_TAX_KEYS.waiverRequest, "entire");
const { federalTax, federalAgi } = PRIOR_YEAR_KEYS;

interface Changes {
  facts?: TaxFactRow[];
  stored?: TaxFactRow;
  withheld?: number;
  decisions?: Record<string, unknown>;
}

/* A joint 2025 return with $200,000 of wages; $5,000 withheld leaves far more than $1,000 to pay. */
function evaluate({ facts = [], stored = lastYear(), withheld = 5_000, decisions = {} }: Changes) {
  const own = base2025Facts().map((fact) =>
    fact.category === "wages"
      ? { ...fact, value: { ...(fact.value as object), box2: withheld } }
      : fact,
  );
  const more = Object.entries({ "decisions.scope.has_digital_assets": false, ...decisions }).map(
    ([key, decision]) => makeDecision(key, decision),
  );
  return evaluateScenario({
    filing: FILING,
    facts: [...facts, ...own, stored],
    decisions: [...base2025Decisions(), ...more],
  });
}
type Scenario = ReturnType<typeof evaluate>;
const asked = (scenario: Scenario) => yearOverYear(scenario).questions.flatMap(({ ids }) => ids);
const line = (scenario: Scenario, id: string) =>
  fieldValue(scenario.forms.get("form-1040")!.fields, `form-1040.line.${id}`);
const files = (scenario: Scenario, formId: string) => scenario.forms.get(formId)!.mustFile;

describe("a couple that married, and one 2024 return on file", () => {
  it("is asked for the other spouse's 2024 tax and income when Form 2210 needs them", () => {
    const waiting = evaluate({});
    expect(pendingInputs(waiting).pendingFacts).toEqual([federalAgi, federalTax]);
    const result = yearOverYear(waiting);
    /* They are pending because of this question, so they do not hold the check up. */
    expect(result.settled).toBe(true);
    expect(result.questions[0]).toEqual({
      ids: [NEW_SPOUSE_ITEM_ID],
      ask:
        "Only one of you is on the 2024 return on file. A form about underpaid tax (Form 2210) may " +
        "belong with this return, and it takes the 2024 tax and adjusted gross income of both of " +
        "you. What are they on the other spouse's 2024 return (lines 24 and 11 of Form 1040), if there " +
        'was one? "Not sure" is a fine answer.',
    });
    /* Enough was withheld: the form asks nothing, and so does the check. */
    expect(asked(evaluate({ withheld: 35_000 }))).not.toContain(NEW_SPOUSE_ITEM_ID);
  });

  it.each<[string, Changes]>([
    ["nothing else about the form", {}],
    ["a decision to file it", { decisions: { "decisions.scope.must_file_2210": true } }],
    ["a request to waive the penalty", { facts: [WAIVER] }],
    ["Form 2210-F, for a farmer", { decisions: { "decisions.scope.must_file_2210_f": true } }],
  ])("opens the draft after 'not sure', with %s", (_what, changes) => {
    const waiting = evaluate(changes);
    expect(asked(waiting)).toContain(NEW_SPOUSE_ITEM_ID);
    const answers = notSure(waiting);
    const open = evaluate({ ...changes, facts: [...answers, ...(changes.facts ?? [])] });
    expect(readyToFile(pendingInputs(open))).toBe(true);
    /* No form and no penalty: the line is blank, so nothing says that none is owed. */
    for (const formId of ["form-2210", "form-2210-f"]) {
      expect(files(open, formId)).toMatchObject({ value: false });
      /* A form with a gap stays on the return, and must not ask again either. */
      expect(open.filingInfo.missingInputs?.[formId]).toEqual([]);
    }
    expect(line(open, "38")).toBeUndefined();
    expect(line(open, "37")).toBe(Number(line(open, "24")) - 5_000);
    const { warnings } = priorYearWorkpaper(open);
    expect(warnings.join()).toContain("Form 2210 (Form 2210-F for a farmer) is left to the CPA");
    expect(warnings.join()).toContain("If a penalty is owed, the IRS figures it and sends a bill.");
    const { answered, questions } = yearOverYear(open);
    expect(answered.map(({ id }) => id)).toContain(NEW_SPOUSE_ITEM_ID);
    expect(questions).toEqual([]);
  });

  it("uses both amounts once they are stated, also after 'not sure'", () => {
    const answers = notSure(evaluate({}));
    const facts = [makeFact("other", federalTax, 21_000), makeFact("other", federalAgi, 150_000)];
    const stated = evaluate({ facts: [...answers, ...facts] });
    /* Box E: 21,000 is less than 90% of this year's tax. */
    expect(files(stated, "form-2210")).toMatchObject({ value: true });
    expect(yearOverYear(stated).answered).toEqual([]);
    expect(priorYearWorkpaper(stated).warnings.join()).not.toContain("left to the CPA");
    /* One of the two alone still leaves the form to the CPA. */
    const half = evaluate({ facts: [...answers, facts[0]!] });
    expect(readyToFile(pendingInputs(half))).toBe(true);
    expect(files(half, "form-2210")).toMatchObject({ value: false });
  });

  it("asks after a second marriage too, once a box other than E files the form", () => {
    const stored = lastYear({
      filingStatus: "married_filing_jointly",
      spouse: { firstName: "Robin", ssn: "400-00-7777" },
      lines: { ...LINES, line36: 900 },
    });
    /* A joint return in both years: box E cannot apply. */
    expect(asked(evaluate({ stored }))).toEqual([JOINT_SPLIT_ITEM_ID]);
    const waiting = evaluate({ stored, facts: [WAIVER] });
    expect(asked(waiting)).toEqual([JOINT_SPLIT_ITEM_ID, NEW_SPOUSE_ITEM_ID]);
    const open = evaluate({ stored, facts: [...notSure(waiting), WAIVER] });
    expect(readyToFile(pendingInputs(open))).toBe(true);
    expect(asked(open)).toEqual([]);
  });
});
