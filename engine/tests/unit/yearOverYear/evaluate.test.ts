/* What is asked now, in what order, and how an answer stands. */

import { describe, expect, it } from "vitest";
import { JOINT_SPLIT_ITEM_ID, makeYearOverYearAnswerKey } from "../../../src/facts";
import { yearOverYear, yearOverYearItems } from "../../../src/yearOverYear/evaluate";
import { LINE_RULES } from "../../../src/yearOverYear/lines";
import { notSure, twoYears, type TwoYears } from "../../helpers/twoYears";

const check = (years: TwoYears) => yearOverYear(twoYears(years));
const asked = (years: TwoYears): string[] => check(years).questions.flatMap(({ ids }) => ids);

const answer = (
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

/* Eight causes, from the most tax to the least. */
const MANY: TwoYears = {
  last: {
    form1040: { lines: { line26: 20_000, line1z: 60_000 } },
    schedule1: {
      line13: 4_000,
      line16: 30_000,
      line17: 9_000,
      line19a: 6_000,
      line20: 7_000,
      line21: 2_500,
    },
  },
  lines: { "form-1040.line.1z": 60_000 },
};
const LARGEST = [
  "line.estimated_tax",
  "line.se_plan",
  "line.se_health",
  "line.ira_deduction",
  "line.alimony_paid",
  "line.hsa",
];

describe("the questions", () => {
  it("asks the six with the most tax at stake, and notes the rest", () => {
    const { questions, notes } = check(MANY);
    expect(questions.map(({ ids }) => ids[0])).toEqual(LARGEST);
    expect(notes.map(({ id }) => id)).toContain("note.not_asked.line.student_loan");
  });

  it("does not bring up a seventh when one is answered", () => {
    const facts = [answer("line.se_plan", 30_000, null)];
    const { questions, answered } = check({ ...MANY, facts });
    expect(questions.map(({ ids }) => ids[0])).toEqual(
      LARGEST.filter((id) => id !== "line.se_plan"),
    );
    expect(answered).toEqual([
      {
        id: "line.se_plan",
        outcome: "expected",
        note: "Did it end? The taxpayer said: yes",
      },
    ]);
  });

  it("waits with a fall until nothing else is pending", () => {
    const early = check({ ...MANY, unsettled: true });
    expect(early).toMatchObject({ compared: "all", settled: false, questions: [], notes: [] });
  });

  /* An answer is recorded for each, so each is named. */
  it("names every missing form in one question", () => {
    const interestPayers = Array.from({ length: 11 }, (_, index) => ({
      name: `Number${index} Prairie Trust`,
      amount: 100 * (index + 1),
    }));
    const { questions } = check({
      last: { form1040: { lines: { line2b: 6_600 } }, recurringSources: { interestPayers } },
    });
    expect(questions).toHaveLength(1);
    expect(questions[0]!.ids).toHaveLength(11);
    for (const { name } of interestPayers) expect(questions[0]!.ask).toContain(`${name} (`);
  });

  const missing: TwoYears["last"] = {
    ...MANY.last,
    form1040: {
      lines: { line26: 20_000, line1z: 60_000, line2b: 400, line6a: 30_000 },
      dependents: [{ firstName: "Leo", lastName: "Sample" }],
    },
    entityCarryovers: { rentals: [{ description: "Rental", address: "12 Oak St" }] },
    recurringSources: {
      interestPayers: [{ name: "First Prairie Bank", amount: 400 }],
      hasForeignAccounts: true,
      formsPresent: ["1040", "Form 8962"],
    },
  };

  it("asks first about what is missing, however small, and then about amounts", () => {
    const { questions } = check({ ...MANY, last: missing });
    expect(questions.map(({ ids }) => ids[0])).toEqual([
      "line.social_security",
      "household.marketplace",
      "form.investment.first-prairie-bank",
      "household.dependent.leo-sample",
      "form.rental.12-oak-street",
      "household.foreign_accounts",
    ]);
  });

  it("asks about every missing form, past the cap too", () => {
    const lines = { line1z: 90_000, line2b: 900, line3b: 900, line4b: 9_000, line5b: 9_000 };
    const form1040 = { lines: { ...lines, line6a: 30_000 } };
    const last = { ...missing, form1040, recurringSources: { formsPresent: ["8962"] } };
    const { questions } = check({ last });
    expect(questions.map(({ ids }) => ids[0]).sort()).toEqual([
      "household.marketplace",
      "line.dividends",
      "line.interest",
      "line.ira",
      "line.pension",
      "line.social_security",
      "line.wages",
    ]);
  });
});

describe("the wording", () => {
  it.each(Object.entries(LINE_RULES).map(([id, { asks }]) => [id, asks]))(
    "%s asks one question",
    (_id, asks) => {
      expect(asks).toMatch(/^[A-Z][^.?]*(\.[^.?]*)?\?$/);
      /* "It ended in March" is true, and three months of it are still to be reported. */
      expect(asks).not.toMatch(/\b(end|ended|closed\?)/);
    },
  );
});

describe("an answer", () => {
  const years = (...stamps: Array<[prior: number | null, current: number | null, now: number]>) =>
    stamps.map(([prior, current, now]) =>
      asked({
        last: { form1040: { lines: { line26: 8_000 } } },
        lines: { "form-1040.line.26": now },
        facts: [answer("line.estimated_tax", prior, current, "not_sure")],
      }),
    );

  it("stands while both amounts stay within 10% or $100, and comes back when one moves", () => {
    expect(years([8_000, 0, 0], [8_000, null, 0], [8_700, 0, 100])).toEqual([[], [], []]);
    expect(years([10_000, 0, 0], [8_000, 0, 900])).toEqual([
      ["line.estimated_tax"],
      ["line.estimated_tax"],
    ]);
  });

  it("is about the amounts that the engine gives for the item", () => {
    const items = yearOverYearItems(twoYears(MANY));
    expect(items.get("line.hsa")).toMatchObject({ prior: 4_000, current: null });
    expect(items.has("line.wages")).toBe(false);
  });

  it("marks a missing form on the checklist", () => {
    const last = { entityCarryovers: { k1s: [{ entityName: "Lakeview Partners LP" }] } };
    const id = "form.k1.lakeview-partners";
    const status = (facts: TwoYears["facts"]) =>
      check({ last, facts, unsettled: true }).checklist.map((entry) => [entry.id, entry.status]);
    expect(status([])).toEqual([[id, "waiting"]]);
    expect(status([answer(id, null, null)])).toEqual([[id, "answered"]]);
  });
});

describe("a joint return last year, not a joint one this year", () => {
  const split: TwoYears = {
    last: {
      form1040: {
        filingStatus: "married_filing_jointly",
        lines: { line1z: 200_000, line26: 9_000, line36: 5_000 },
      },
      charitableCarryover: { totalCarryover: 12_000 },
      entityCarryovers: { k1s: [{ entityName: "Lakeview Partners LP" }] },
      /* An account that the two divided. */
      recurringSources: { interestPayers: [{ name: "Harbor Ridge", amount: 3_000 }] },
    },
    /* Both fell by more than half, and are still here. */
    lines: { "form-1040.line.1z": 80_000, "form-1040.line.26": 2_000 },
    info: { interestPayers: [{ payerName: "Harbor Ridge", amount: 1_200 }] },
  };

  /* "Not sure" about the shares. */
  const answersOf = (years: TwoYears) =>
    notSure(twoYears(years))
      .filter(({ key }) => key === makeYearOverYearAnswerKey(JOINT_SPLIT_ITEM_ID))
      .map(({ category, key, value }): [string, string, unknown] => [category, key, value]);

  it("asks for the shares and the missing forms, not about each line", () => {
    const { questions, notes, lines } = check(split);
    expect(questions.map(({ ids }) => ids)).toEqual([
      [JOINT_SPLIT_ITEM_ID],
      ["form.k1.lakeview-partners"],
    ]);
    expect(questions[0]!.ask).toBe(
      "Your 2024 return was joint and this one is not, so only your own part of each of these " +
        "amounts belongs here: the federal refund put toward 2025 tax ($5,000) and gifts to charity " +
        "not deducted yet ($12,000). How much of each is yours? " +
        '"Not sure" is a fine answer.',
    );
    expect(notes.map(({ id }) => id)).toContain("note.status");
    expect(lines).toEqual([]);
  });

  it.each([
    ["single", "yourself"],
    ["qualifying_surviving_spouse", "yourself or as a survivor"],
  ])("asks a %s filer once about every line that is gone, and about no fall", (status, whose) => {
    const years = (line6a: number): TwoYears => ({
      last: {
        form1040: {
          filingStatus: "married_filing_jointly",
          lines: { line1z: 90_000, line2b: 4_000, line5b: 9_600, line6a: 21_000, line6b: 3_000 },
        },
        schedule1: { line20: 400, line21: 900 },
      },
      lines: {
        "form-1040.line.1z": 30_000,
        "form-1040.line.2b": 300,
        "form-1040.line.6a": line6a,
      },
      info: { filingStatus: status } as TwoYears["info"],
    });
    expect(check(years(0)).questions).toEqual([
      {
        ids: ["line.social_security", "line.pension", "line.student_loan"],
        ask:
          "Your 2024 return was joint. It had Social Security benefits ($21,000), pensions and " +
          "annuities ($9,600) and student loan interest ($900), and this one has none of it. Did " +
          `you have any of it in 2025, ${whose}?`,
      },
    ]);
    expect(asked(years(8_000))).toEqual(["line.pension", "line.student_loan"]);
  });

  it("asks a surviving spouse about no wages, and anyone else once", () => {
    const wages = (filingStatus: string): TwoYears => ({
      last: {
        form1040: {
          filingStatus: "married_filing_jointly",
          lines: { line1z: 90_000, line25d: 9_000 },
        },
      },
      info: { filingStatus } as TwoYears["info"],
    });
    expect(asked(wages("single"))).toEqual(["line.wages"]);
    expect(asked(wages("qualifying_surviving_spouse"))).toEqual([]);
  });

  it("asks for each share until it is stated, 0 included", () => {
    const gifts: [string, string, unknown] = ["charitable", "charitable.carryover", 0];
    const refund: typeof gifts = [
      "estimated_payments",
      "estimated_tax.prior_year_overpayment_applied",
      2_500,
    ];
    const [first] = check({ ...split, facts: [gifts] }).questions;
    expect(first!.ask).toBe(
      "Your 2024 return was joint and this one is not, so only your own part of this amount " +
        "belongs here: the federal refund put toward 2025 tax ($5,000). How much of it is yours? " +
        '"Not sure" is a fine answer.',
    );
    expect(asked({ ...split, facts: [gifts, refund] })).toEqual(["form.k1.lakeview-partners"]);
  });

  it("goes on without the shares when the taxpayer is not sure", () => {
    const scenario = twoYears({ ...split, facts: answersOf(split) });
    expect(scenario.jointAmountsToDivide).toEqual([]);
    const { questions, answered } = yearOverYear(scenario);
    expect(questions.map(({ ids }) => ids)).toEqual([["form.k1.lakeview-partners"]]);
    expect(answered.map(({ id }) => id)).toEqual([JOINT_SPLIT_ITEM_ID]);
  });

  it("asks for an amount that comes after the answer, alone, and never for one twice", () => {
    const scheduleD = { line7: -5_000, line15: -40_000, line16: -45_000, line21: -3_000 };
    const lines = {
      line1z: 200_000,
      line26: 9_000,
      line36: 5_000,
      line11: 180_000,
      line15: 150_000,
    };
    const form1040 = { filingStatus: "married_filing_jointly", lines };
    const more = { ...split, last: { ...split.last, form1040, scheduleD } };
    const first = answersOf(split);
    const later = check({ ...more, facts: first });
    expect(later.questions[0]).toMatchObject({ ids: [JOINT_SPLIT_ITEM_ID] });
    expect(later.questions[0]!.ask).toContain(
      "belongs here: unused short-term capital losses ($2,000) and unused long-term capital losses ($40,000).",
    );
    expect(later.questions[0]!.ask).not.toContain("gifts to charity");
    expect(later.answered).toEqual([]);
    /* The second answer replaces the first and covers both, also an amount that has a share for now. */
    const gifts: [string, string, unknown] = ["charitable", "charitable.carryover", 500];
    for (const facts of [first, [...first, gifts]]) {
      const second = answersOf({ ...more, facts });
      expect(asked({ ...more, facts: second })).toEqual(["form.k1.lakeview-partners"]);
      expect(twoYears({ ...more, facts: second }).jointAmountsToDivide).toEqual([]);
    }
  });
});
