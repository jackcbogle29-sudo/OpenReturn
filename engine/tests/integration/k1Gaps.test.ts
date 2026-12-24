import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src";
import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_AMT_CALIFORNIA_ADJUSTMENT_KEYS,
  CA_AMT_CALIFORNIA_KEYS,
  CA_AMT_KEYS,
  CA_PAYMENT_KEYS,
  INVESTMENT_INTEREST_KEYS,
  makeCaPteElectiveCreditFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeSection1256ContractFactKey,
  makeTrustK1FactKey,
  MORTGAGE_KEYS,
  NET_INVESTMENT_INCOME_KEYS,
  PRIOR_YEAR_KEYS,
  SECTION_1231_KEYS,
  SECTION_1256_CARRYBACK_KEY,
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
 * K-1s is on the return of a Californian who itemizes, and the boxes that reach a
 * form with gaps of its own on returns where such a gap comes up.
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
  "decisions.scope.must_file_540nr": false,
  "decisions.scope.ca_residency": "full_year",
};
/* A couple in Texas with income from California: Form 540NR. */
const NONRESIDENT = {
  ...SCOPE,
  "decisions.itemize_vs_standard": "standard",
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.must_file_540nr": true,
  "decisions.scope.ca_residency": "non_resident",
};
type Scope = typeof SCOPE;

const decisionsFor = (scope: Scope) => [
  ...matScenario.decisions.filter(({ decisionKey }) => !(decisionKey in scope)),
  ...Object.entries(scope).map(([key, decision]) =>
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
const evaluate = (facts: TaxFactRow[], scope: Scope = SCOPE) =>
  evaluateScenario({
    filing: { id: "k1-gaps", taxYear: matScenario.taxYear },
    facts: [
      ...own,
      ...ANSWERS.map(([category, key, value]) => row(category, key, value)),
      ...facts,
    ],
    decisions: decisionsFor(scope),
    authEmail: null,
  });

const totalsOf = ({ forms }: ReturnType<typeof evaluate>, scope: Scope = SCOPE) =>
  [
    "form-1040.line.24",
    scope === SCOPE ? "form-540.line.64_total_tax" : "form-540nr.2.line.74_total_tax",
  ].map((id) => ({
    id,
    line: forms.get(id.split(".")[0])?.fields.find((each) => each.fieldId === id)?.result,
  }));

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

/* What else is on the return: more boxes, the owner's own answers, other facts. */
interface Return {
  boxes?: K1Box[];
  k1?: object;
  holding?: object;
  facts?: typeof ANSWERS;
  scope?: Scope;
}

/* The return with one K-1 whose owner has answered everything, and what is still open. */
function withK1(form: keyof typeof FORMS, box: K1Box, on: Return = {}) {
  const { keyOf, interest, header, works } = FORMS[form];
  const boxes = [box, ...(on.boxes ?? []), { box: interest, amount: 50 }];
  const k1 = { form, entityName: NAME, entityEin: "00-0004101", boxes, ...header, ...on.k1 };
  const holding = {
    ...QUIET,
    partialDisposal: undefined,
    materiallyParticipated: works,
    ...on.holding,
  };
  const facts = [
    row("k1", keyOf("ash"), k1),
    row("k1", makeK1HoldingFactKey("ash"), holding),
    ...(on.facts ?? []).map(([category, key, value]) => row(category, key, value)),
  ];
  const result = evaluate(facts, on.scope);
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
  return totalsOf(result, k1[2]?.scope).flatMap(({ id, line }) => {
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
    k1: {
      section199A: {
        qualifiedBusinessIncome: 1000,
        w2Wages: 0,
        qualifiedPropertyUbia: 0,
        specifiedService: false,
      },
    },
  };
  it.each<[string, keyof typeof FORMS, K1Box, Return?]>([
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
  ])("has its reason for %s", { timeout: 60_000 }, (_name, form, box, on) => {
    expect(unnamedGaps(form, { amount: 1000, ...box }, on)).toEqual([]);
  });

  /* $5,500 of foreign income on Schedule K-3, and interest that Form 1116 apportions by assets. */
  /* No loan to the business, and California has no gain that the federal K-1 has not. */
  const PLAIN = { debtBasisAtStart: 0, californiaCapitalGain: 0, californiaSection1231Gain: 0 };
  const FOREIGN: Return = {
    holding: PLAIN,
    k1: {
      partnerType: "general",
      scheduleK3Attached: true,
      scheduleK3: {
        foreignIncome: [
          { country: "Japan", ordinaryDividends: 1500, qualifiedDividends: 4000, foreignTax: 650 },
        ],
        totalGrossIncome: 28000,
        otherParts: false,
      },
    },
    facts: [
      ["other", PRIOR_YEAR_KEYS.foreignTaxCarryoverPassive, 0],
      ["other", PRIOR_YEAR_KEYS.foreignLossAccounts, false],
      ...[
        INVESTMENT_INTEREST_KEYS.expensePaid,
        INVESTMENT_INTEREST_KEYS.disallowedCarryover,
        INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain,
        INVESTMENT_INTEREST_KEYS.investmentExpenses,
        INVESTMENT_INTEREST_KEYS.caDisallowedCarryover,
      ].map((key): (typeof ANSWERS)[number] => ["deductions", key, 0]),
    ],
  };
  const CARRYBACK = { elects: true, amount: 20000 };
  /* A $50,000 loss from the taxpayer's own futures. */
  const CONTRACTS_LOSS: (typeof ANSWERS)[number] = [
    "capital_gains",
    makeSection1256ContractFactKey("crude"),
    { description: "Crude oil futures", gainOrLoss: -50000 },
  ];
  const CREDIT = { entityName: NAME, entityId: "0000002", credit: 400 };

  /* A form's own rules write these reasons, and none has the word K-1 in it. */
  it.each<[string, string, keyof typeof FORMS, K1Box, Return]>([
    [
      "a general partner's foreign tax next to investment interest",
      "asset method",
      "1065",
      { box: "21", amount: 650 },
      {
        ...FOREIGN,
        boxes: [
          { box: "6a", amount: 6000 },
          { box: "13", code: "H", amount: 3000 },
          { box: "20", code: "A", amount: 8000 },
        ],
      },
    ],
    [
      "a shareholder's foreign tax next to investment interest",
      "asset method",
      "1120-S",
      { box: "16", code: "F", amount: 650 },
      {
        ...FOREIGN,
        boxes: [
          { box: "5a", amount: 6000 },
          { box: "12", code: "H", amount: 3000 },
          { box: "17", code: "A", amount: 8000 },
        ],
      },
    ],
    [
      "a section 1256 loss that the user carries back",
      "Box D is checked",
      "1065",
      { box: "11", code: "C", amount: -50000 },
      { facts: [["capital_gains", SECTION_1256_CARRYBACK_KEY, CARRYBACK]] },
    ],
    [
      "a nonresident's gain on business property that California figures at another amount",
      "Schedule D-1",
      "1065",
      { box: "10", amount: 40000 },
      { scope: NONRESIDENT, boxes: [{ box: "2", amount: 30000 }] },
    ],
    [
      "a nonresident's rental loss",
      "FTB 3801",
      "1065",
      { box: "2", amount: -8000 },
      { scope: NONRESIDENT },
    ],
    [
      "a nonresident's loss from a business they work in",
      "FTB 3805V",
      "1120-S",
      { box: "1", amount: -1000 },
      { scope: NONRESIDENT, holding: PLAIN },
    ],
    [
      "a nonresident's section 1256 gain",
      "Schedule D (540NR): Form 6781",
      "1065",
      { box: "11", code: "C", amount: 1000 },
      { scope: NONRESIDENT },
    ],
    [
      "a nonresident's elective tax credit",
      "FTB 3804-CR",
      "1065",
      { box: "1", amount: 50000 },
      {
        scope: NONRESIDENT,
        facts: [["state_local_tax", makeCaPteElectiveCreditFactKey("ash"), CREDIT]],
      },
    ],
  ])("has its form's own reason for %s", { timeout: 60_000 }, (_name, words, form, box, on) => {
    const { result, open } = withK1(form, box, on);
    expect(totalsOf(result, on.scope).some(({ line }) => line?.ok !== true)).toBe(true);
    expect(open.flatMap(({ partsNotHandled }) => partsNotHandled).join()).toContain(words);
  });

  /* Schedule CA (540NR) column E of Schedule 1 lines 8c, 8z and 24k. */
  it.each<[line: string, form: keyof typeof FORMS, box: K1Box]>([
    ["b8c", "1065", { box: "11", code: "E" }],
    ["b8z", "1065", { box: "11", code: "A", kind: "ordinary_portfolio" }],
    ["c24k", "1041", { box: "11", code: "A" }],
  ])("asks a nonresident's California amount on line %s", (line, form, box) => {
    const { pendingFacts, open } = withK1(form, { amount: 1000, ...box }, { scope: NONRESIDENT });
    const key = `ca_540nr.california_amount.${line}`;
    expect(pendingFacts).toContain(key);
    expect(open.flatMap(({ questions }) => questions.map(({ factKey }) => factKey))).toContain(key);
  });

  it("does not name another document's gap on a form that no item of the K-1 reaches", () => {
    const on: Return = {
      holding: PLAIN,
      facts: [["capital_gains", SECTION_1256_CARRYBACK_KEY, CARRYBACK], CONTRACTS_LOSS],
    };
    const { result, open } = withK1("1065", { box: "6a", amount: 100 }, on);
    expect(totalsOf(result)[0].line?.ok).not.toBe(true);
    expect(open.flatMap(({ partsNotHandled }) => partsNotHandled)).toEqual([]);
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
    const { open } = withK1(form, { amount: 1000, ...box }, { holding: PLAIN });
    const asked = open.flatMap(({ questions }) => questions.map(({ factKey }) => factKey));
    expect(asked).toEqual([key]);
  });

  /* Schedule P (540NR) lines 17 and 27, and the California part of a line of Part I (line 29). */
  const { amtiExclusion } = CA_AMT_KEYS;
  const EXCLUDED = CA_AMT_CALIFORNIA_KEYS.amtiExclusionBusinessIncome;
  const receipts = (aggregateGrossReceipts: number): (typeof ANSWERS)[number] => [
    "other",
    amtiExclusion,
    { aggregateGrossReceipts, businessTaxableIncome: 1000 },
  ];
  it.each<[string, string, K1Box, typeof ANSWERS]>([
    ["the sales and income of their businesses", amtiExclusion, { box: "2" }, []],
    ["California's part of that income", EXCLUDED, { box: "2" }, [receipts(400_000)]],
    [
      "California's part of a minimum tax amount",
      CA_AMT_CALIFORNIA_ADJUSTMENT_KEYS.passiveActivities,
      { box: "17", code: "A" },
      [receipts(2_000_000), ["other", CA_AMT_ADJUSTMENT_KEYS.passiveActivities, 800]],
    ],
  ])("asks a nonresident %s", { timeout: 60_000 }, (_name, key, box, facts) => {
    const on: Return = { scope: NONRESIDENT, facts, holding: PLAIN };
    const { pendingFacts, open } = withK1("1065", { amount: 1000, ...box }, on);
    expect(pendingFacts).toContain(key);
    const asked = open.flatMap(({ questions }) => questions.map(({ factKey }) => factKey));
    expect(asked.filter((each) => each === key)).toEqual([key]);
  });

  it("asks for a business's credits when its gain on property is California's alone", () => {
    const { open } = withK1("1065", { box: "17", code: "B", amount: 1000 });
    const asked = open.flatMap(({ questions }) => questions.map(({ factKey }) => factKey));
    expect(asked).toContain(makeCaPteElectiveCreditFactKey("ash"));
  });
});
