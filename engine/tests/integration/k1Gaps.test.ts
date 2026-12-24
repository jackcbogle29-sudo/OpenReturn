import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src";
import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_PAYMENT_KEYS,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  MORTGAGE_KEYS,
  NET_INVESTMENT_INCOME_KEYS,
  SECTION_1231_KEYS,
  STATE_INCOME_TAX_KEYS,
  type K1Box,
} from "../../src/facts";
import type { TaxFactRow } from "../../src/facts/rows";
import { BOX_TABLES } from "../../src/federal/passThrough/items";
import { k1OpenQuestions } from "../../src/k1Questions";
import { decisionRow } from "../helpers/fixtureBuilders";
import { QUIET } from "../helpers/k1Answers";
import { scenarioHarness } from "../helpers/scenarioHarness";
import { matScenario } from "../scenarios/synthetic/mat";

/*
 * No K-1 leaves a tax blank in silence: a blank total tax has its reason, or
 * its open question, in what the K-1 questions return. Each box and code of the
 * K-1s is on the return of a Californian who itemizes.
 */

const { row } = scenarioHarness(matScenario);

/* Wages of 450,000, past every limit that a small amount could cross. */
const WAGES = { box1: 450000, box3: 176100, box5: 450000, box6: 8775, box12: [] };
const own = matScenario.facts
  .filter(({ category }) => category !== "k1")
  .map((fact) =>
    fact.category === "wages" ? { ...fact, value: { ...(fact.value as object), ...WAGES } } : fact,
  );

const SCOPE = {
  "decisions.itemize_vs_standard": "itemized",
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
};
const decisions = [
  ...matScenario.decisions.filter(({ decisionKey }) => !(decisionKey in SCOPE)),
  ...Object.entries(SCOPE).map(([key, decision]) =>
    decisionRow({
      userId: matScenario.userId,
      taxYear: matScenario.taxYear,
      key,
      decision,
      rationale: "test",
    }),
  ),
];

/* The return with these facts added. */
const evaluate = (facts: TaxFactRow[]) =>
  evaluateScenario({
    filing: { id: "k1-gaps", taxYear: matScenario.taxYear },
    facts: [
      ...own,
      ...ANSWERS.map(([category, key, value]) => row(category, key, value)),
      ...facts,
    ],
    decisions,
    authEmail: null,
  });

const totalsOf = ({ forms }: ReturnType<typeof evaluate>) =>
  TOTALS.map((id) => ({
    id,
    line: forms.get(id.split(".")[0])?.fields.find((each) => each.fieldId === id)?.result,
  }));

const TOTALS = ["form-1040.line.24", "form-540.line.64_total_tax"];

const ANSWERS: Array<[category: string, key: string, value: unknown]> = [
  ["medical", "medical.expenses_total", 0],
  ["state_local_tax", STATE_INCOME_TAX_KEYS.estimatedPayments, 0],
  ["state_local_tax", STATE_INCOME_TAX_KEYS.priorYearBalancePaid, 0],
  ["mortgage", MORTGAGE_KEYS.interestForm1098, 0],
  ["mortgage", MORTGAGE_KEYS.interestNotForm1098, 0],
  ["mortgage", MORTGAGE_KEYS.pointsNotForm1098, 0],
  ["state_local_tax", "state_local_tax.real_estate", 5000],
  ["state_local_tax", "state_local_tax.personal_property", 300],
  ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
  ["charitable", "charitable.cash", 30000],
  ["charitable", "charitable.noncash", 0],
  ["charitable", "charitable.carryover", 0],
  ["charitable", "charitable.all_to_fifty_percent_organizations", true],
  ["other", "misc_deductions.investment_fees", 0],
  ["foreign_tax_credit", "foreign_tax_credit.some_tax_not_creditable", false],
  ["estimated_payments", CA_PAYMENT_KEYS.k1EstimatedTax, 0],
  ["other", SECTION_1231_KEYS.nonrecapturedLosses, 0],
  ["investment_income", NET_INVESTMENT_INCOME_KEYS.trustMagiAdjustment, 0],
  ["investment_income", NET_INVESTMENT_INCOME_KEYS.additionalModifications, 0],
];

const FORMS = {
  "1041": { keyOf: makeTrustK1FactKey, interest: "1", header: {}, works: false },
  "1065": {
    keyOf: makePartnershipK1FactKey,
    interest: "5",
    header: { partnerType: "limited" },
    works: false,
  },
  "1120-S": {
    keyOf: makeSCorporationK1FactKey,
    interest: "4",
    header: { sharesAtStart: 100, sharesAtEnd: 100 },
    works: true,
  },
} as const;

const NAME = "Ash Hollow";

/* The return with one K-1 whose owner has answered everything, and what is still open. */
function withK1(form: keyof typeof FORMS, box: K1Box, more: object = {}) {
  const { keyOf, interest, header, works } = FORMS[form];
  const boxes = [box, { box: interest, amount: 50 }];
  const k1 = { form, entityName: NAME, entityEin: "00-0004101", boxes, ...header, ...more };
  const holding = { ...QUIET, partialDisposal: undefined, materiallyParticipated: works };
  const result = evaluate([
    row("k1", keyOf("ash"), k1),
    row("k1", makeK1HoldingFactKey("ash"), holding),
  ]);
  const { pendingFacts } = pendingInputs(result);
  return { result, pendingFacts, open: k1OpenQuestions({ ...result, pendingFacts }) };
}

/* The reason of each blank total that nothing names, "wait" for one that waits with no question. */
function unnamedGaps(...k1: Parameters<typeof withK1>): string[] {
  const { result, pendingFacts, open } = withK1(...k1);
  const named = open.flatMap((each) => [...each.notHandled, ...each.partsNotHandled]);
  const asked = open.some(({ questions }) =>
    questions.some(({ factKey }) => pendingFacts.includes(factKey)),
  );
  return totalsOf(result).flatMap(({ id, line }) => {
    if (line?.ok) return [];
    if (line === undefined) return [`${id}: no line`];
    const reason = line.behindGap?.reason ?? (line.unsupported ? line.reason : undefined);
    const isNamed = reason === undefined ? asked : named.some((each) => reason.includes(each));
    return isNamed ? [] : [`${id}: ${reason ?? "wait"}`];
  });
}

describe("a total tax that a K-1 leaves blank", () => {
  it("is a number on the same return with no K-1", () => {
    expect(totalsOf(evaluate([])).map(({ line }) => line?.ok)).toEqual([true, true]);
  });

  it.each(Object.keys(FORMS) as Array<keyof typeof FORMS>)(
    "has its reason in the K-1's questions, for every box of Form %s",
    { timeout: 3_000_000 },
    async (form) => {
      const mute: Record<string, string[]> = {};
      for (const { box, code } of BOX_TABLES[form]) {
        // Vitest's worker reports between turns of the event loop.
        await setImmediate();
        const gaps = unnamedGaps(form, { box, code, amount: 1000, kind: undefined });
        if (gaps.length > 0) mute[`${box}${code ?? ""}`] = gaps;
      }
      expect(mute).toEqual({});
    },
  );

  const STATEMENT = {
    section199A: {
      qualifiedBusinessIncome: 1000,
      w2Wages: 0,
      qualifiedPropertyUbia: 0,
      specifiedService: false,
    },
  };
  it.each<[string, keyof typeof FORMS, K1Box, object?]>([
    [
      "a trust's business income on the 199A statement",
      "1041",
      { box: "14", code: "I" },
      STATEMENT,
    ],
    [
      "a trust's mortgage interest",
      "1041",
      { box: "11", code: "B", kind: "home_mortgage_interest" },
    ],
    [
      "a trust's investment interest",
      "1041",
      { box: "11", code: "B", kind: "investment_interest" },
    ],
    ["an ordinary gain", "1065", { box: "11", code: "ZZ", kind: "other" }],
    ["a limited partner's rental loss", "1065", { box: "2", amount: -1000 }],
  ])("has its reason for %s", { timeout: 60_000 }, (_name, form, box, more) => {
    expect(unnamedGaps(form, { amount: 1000, ...box }, more)).toEqual([]);
  });

  /* Schedule P (540) Part I: the federal K-1 shows the item and not California's amount. */
  it.each<[string, keyof typeof FORMS, K1Box, string]>([
    ["a trust's item", "1041", { box: "12", code: "A" }, "estateOrTrustBeneficiary"],
    ["depreciation of an own business", "1120-S", { box: "15", code: "A" }, "postDepreciation"],
    ["depreciation of an investment", "1065", { box: "17", code: "A" }, "passiveActivities"],
    ["a gain or loss", "1065", { box: "17", code: "B" }, "adjustedGainOrLoss"],
    ["depletion of an own business", "1120-S", { box: "15", code: "C" }, "depletion"],
  ])("asks California's own minimum tax amount for %s", { timeout: 60_000 }, (...each) => {
    const [, form, box, line] = each;
    const key = CA_AMT_ADJUSTMENT_KEYS[line as keyof typeof CA_AMT_ADJUSTMENT_KEYS];
    const { open } = withK1(form, { amount: 1000, ...box });
    const asked = open.flatMap(({ questions }) => questions.map(({ factKey }) => factKey));
    expect(asked).toEqual([key]);
  });
});
