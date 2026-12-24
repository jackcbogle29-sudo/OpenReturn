/* A pair of years for the year-over-year check, written with only the amounts that a test is about. */

import {
  makeYearOverYearAnswerKey,
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  type TaxFactRow,
} from "../../src/facts/index.js";
import type { FilingInfo } from "../../src/filingInfo.js";
import { resolvePriorYearFacts } from "../../src/worksheets/priorYear/index.js";
import { yearOverYear, yearOverYearItems } from "../../src/yearOverYear/evaluate.js";
import type { ComparedScenario } from "../../src/yearOverYear/types.js";

const INCOME = ["line1z", "line2b", "line3b", "line4b", "line5b", "line6b", "line7", "line8"];

export interface TwoYears {
  /* Last year's stored forms by the short name of their key. form1040 gets a line 9 that adds up. */
  last?: Partial<Record<keyof typeof PRIOR_YEAR_RETURN_KEYS, object>>;
  /* This year's lines by field id. */
  lines?: Record<string, number>;
  /* This year's facts. */
  facts?: Array<[category: string, key: string, value: unknown, sourceNote?: string]>;
  info?: Partial<FilingInfo>;
  /* Something else on the return is still pending. */
  unsettled?: boolean;
}

const fact = (category: string, key: string, value: unknown, sourceNote = "test"): TaxFactRow => ({
  id: key,
  userId: "u",
  taxYear: 2025,
  category,
  key,
  value,
  sourceNote,
  createdAt: "2026-02-01T00:00:00Z",
});

/* A filer with nothing else pending. */
const FILER = {
  filingStatus: "single",
  californiaFilingStatus: "single",
  caResidencyStatus: "full_year",
  taxpayerFirstName: "Robin",
  taxpayerLastName: "Sample",
  taxpayerSSN: "400-00-0001",
  taxpayerDateOfBirth: "05/05/1980",
  taxpayerOccupation: "Teacher",
  taxpayerPhone: "555-0100",
  homeAddressLine1: "1 Test Way",
  homeAddressCity: "Fresno",
  homeAddressState: "CA",
  homeAddressZip: "93701",
} as unknown as Partial<FilingInfo>;

/* Every form that has a line here is filed. */
function formsOf(lines: Record<string, number>): ComparedScenario["forms"] {
  const forms = new Map<string, { fields: object[] }>();
  for (const [fieldId, value] of Object.entries(lines)) {
    const formId = fieldId.split(".")[0]!;
    const filed = { mustFile: { ok: true, value: true }, missingInputs: [], fields: [] };
    const form = forms.get(formId) ?? filed;
    form.fields.push({ fieldId, result: { ok: true, value } });
    forms.set(formId, form);
  }
  return forms as unknown as ComparedScenario["forms"];
}

export function twoYears({
  last,
  lines = {},
  facts = [],
  info,
  unsettled,
}: TwoYears): ComparedScenario {
  const stored = Object.entries({ form1040: {}, ...last }).map(([name, value]) => {
    const { lines: printed, ...rest } = value as { lines?: Record<string, number> };
    const line9 = INCOME.reduce((total, line) => total + (printed?.[line] ?? 0), 0);
    const whole =
      name === "form1040"
        ? {
            filingStatus: "single",
            address: { state: "CA" },
            ...rest,
            lines: { line9, ...printed },
          }
        : value;
    return fact(
      PRIOR_YEAR_RETURN_CATEGORY,
      PRIOR_YEAR_RETURN_KEYS[name as keyof typeof PRIOR_YEAR_RETURN_KEYS],
      { returnYear: 2024, ...whole },
    );
  });
  const rows = [...facts.map((row) => fact(...row)), ...(last ? stored : [])];
  const filingInfo = { ...FILER, ...info } as FilingInfo;
  return {
    filing: { id: "f", taxYear: 2025 },
    facts: rows,
    forms: formsOf(lines),
    filingInfo,
    assumptionsInUse: unsettled ? [fact("other", "estimated.amount", 1)] : [],
    factsWaitingForRate: [],
    jointAmountsToDivide: resolvePriorYearFacts(rows, filingInfo).toDivide,
  };
}

/* The taxpayer is not sure of anything that is asked, written as Cade writes it (answer-last-year-questions). */
export function notSure(scenario: ComparedScenario): TaxFactRow[] {
  const items = yearOverYearItems(scenario);
  return yearOverYear(scenario)
    .questions.flatMap(({ ids }) => ids)
    .map((id) => {
      const { ask, ...about } = items.get(id)!;
      return fact("other", makeYearOverYearAnswerKey(id), { outcome: "not_sure", ...about }, ask);
    });
}

export const check = (years: TwoYears) => yearOverYear(twoYears(years));

/* The ids that are asked about. */
export const asked = (years: TwoYears): string[] =>
  check(years).questions.flatMap(({ ids }) => ids);

/* The taxpayer's answer to one item, as a fact of `TwoYears`. */
export const answer = (
  id: string,
  prior: number | null,
  current: number | null,
  outcome = "expected",
): [string, string, unknown, string] => [
  "other",
  makeYearOverYearAnswerKey(id),
  { outcome, prior, current },
  "Did it end? The taxpayer said: yes",
];
