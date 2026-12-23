/* What is asked now, in what order, how an answer stands, and when the two years are not compared. */

import { describe, expect, it } from "vitest";
import { JOINT_SPLIT_ITEM_ID, makeYearOverYearAnswerKey } from "../../../src/facts";
import { yearOverYear, yearOverYearItems } from "../../../src/yearOverYear/evaluate";
import { LINE_RULES } from "../../../src/yearOverYear/lines";
import { twoYears, type TwoYears } from "../../helpers/twoYears";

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
    lines: { "form-1040.line.1z": 80_000 },
    info: { interestPayers: [{ payerName: "Harbor Ridge", amount: 1_200 }] },
  };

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
    const total = yearOverYearItems(twoYears(split)).get(JOINT_SPLIT_ITEM_ID)!.prior;
    const facts = [answer(JOINT_SPLIT_ITEM_ID, total, null, "not_sure")];
    const scenario = twoYears({ ...split, facts });
    expect(scenario.jointAmountsToDivide).toEqual([]);
    const { questions, answered } = yearOverYear(scenario);
    expect(questions.map(({ ids }) => ids)).toEqual([["form.k1.lakeview-partners"]]);
    expect(answered.map(({ id }) => id)).toEqual([JOINT_SPLIT_ITEM_ID]);
  });
});

describe("two years that are not compared", () => {
  it("asks nothing with no return on file", () => {
    expect(check({ lines: { "form-1040.line.1z": 90_000 } })).toEqual({
      compared: "nothing",
      whyNot: null,
      settled: true,
      checklist: [],
      questions: [],
      answered: [],
      notes: [],
      lines: [],
    });
  });

  it("asks nothing of a return for another year", () => {
    const { compared, whyNot, questions } = check({
      last: { form1040: { returnYear: 2023, lines: { line1z: 90_000 } } },
    });
    expect({ compared, whyNot, questions }).toEqual({
      compared: "nothing",
      whyNot: "The return on file is for 2023, not for 2024.",
      questions: [],
    });
  });

  it("says that the list of payers may be incomplete when it adds up to less than its line", () => {
    const whyNot = (...amounts: Array<number | undefined>) =>
      check({
        last: {
          form1040: { lines: { line2b: 12_400 } },
          recurringSources: {
            interestPayers: amounts.map((amount, index) => ({ name: `Prairie ${index}`, amount })),
          },
        },
      }).whyNot;
    expect(whyNot(9_000, 100)).toBe(
      "The payers read from the 2024 return add up to $9,100 of its $12,400 of interest, so the " +
        "list of who paid may be incomplete.",
    );
    expect(whyNot(12_000, 390)).toBeNull();
    /* No payer is named below $1,500, and a page can print a name with no amount. */
    expect(whyNot()).toBeNull();
    expect(whyNot(9_000, undefined)).toBeNull();
  });

  describe("a return of somebody else", () => {
    const delphine = { firstName: "Delphine", lastName: "Okoro", ssn: "400-00-0999" };
    const years = (taxpayer: object, rest: object = {}, facts: TwoYears["facts"] = []) => ({
      last: {
        form1040: { taxpayer, ...rest, address: { state: "OH" }, lines: { line1z: 90_000 } },
        recurringSources: { w2Employers: [{ name: "Mill Creek Schools", amount: 90_000 }] },
      },
      facts,
    });

    it("asks only whether it is the right file, and compares nothing", () => {
      const result = check(years(delphine));
      expect(result).toMatchObject({ compared: "nothing", checklist: [], notes: [], lines: [] });
      expect(result.whyNot).toBe("The 2024 return on file is for another person.");
      expect(result.questions).toEqual([
        {
          ids: ["household.another_person"],
          ask:
            "The 2024 return on file is for Delphine Okoro: neither the name nor the number is " +
            "yours. Is it the right file?",
        },
      ]);
    });

    it.each<[string, object, object]>([
      ["the number is the same", { ...delphine, ssn: "XXX-XX-0001" }, {}],
      ["the first name is the same", { ...delphine, firstName: "ROBIN" }, {}],
      ["the page masks the number", { ...delphine, ssn: undefined }, {}],
      [
        "the filer was the spouse",
        delphine,
        { spouse: { firstName: "Robin", ssn: "400-00-0001" } },
      ],
      ["the spouse's number is masked", delphine, { spouse: { firstName: "Ari" } }],
    ])("compares when %s", (_what, taxpayer, rest) => {
      expect(check(years(taxpayer, rest)).compared).toBe("all");
    });

    it("compares when the taxpayer says that it is theirs", () => {
      const said = (outcome: "expected" | "not_sure") =>
        check(years(delphine, {}, [answer("household.another_person", null, null, outcome)]));
      expect(said("expected").compared).toBe("all");
      expect(said("not_sure")).toMatchObject({ compared: "nothing", questions: [] });
    });
  });

  it("compares no amount of a return whose cents were read as dollars", () => {
    const now = { "form-1040.line.1z": 220_000, "form-1040.line.2b": 700 };
    const years = (times: number, dividends = 3_000): TwoYears => ({
      last: {
        form1040: {
          lines: { line1z: 212_300 * times, line2b: 740 * times, line3b: 2_790 * times },
        },
      },
      lines: { ...now, "form-1040.line.3b": dividends },
    });
    const misread = check(years(100));
    expect(misread).toMatchObject({ compared: "sources_only", questions: [], lines: [] });
    expect(misread.whyNot).toContain("about 100 times this year's");
    expect(check(years(1))).toMatchObject({ compared: "all", whyNot: null });
    const home = {
      ...years(100).last,
      scheduleA: { line8a: 900_000, line5b: 400_000 },
    };
    const facts: TwoYears["facts"] = [
      ["d", "mortgage.interest_form_1098", 0],
      ["d", "state_local_tax.real_estate", 0],
    ];
    expect(check({ ...years(100), last: home, facts }).questions[0]!.ask).toBe(
      "You paid mortgage interest and property tax in 2024 and none in 2025. Did you sell the home?",
    );
    /* One line that is not 100 times this year's: the fall is real. */
    expect(check(years(100, 200_000)).compared).toBe("all");
  });

  it("does not take a row for another page as a payer", () => {
    const attached = { name: "See attached statement", amount: 12_400 };
    const { whyNot, checklist, questions } = check({
      last: {
        form1040: { lines: { line2b: 12_400 } },
        recurringSources: { interestPayers: [attached] },
      },
    });
    expect(whyNot).toContain("add up to $0 of its $12,400 of interest");
    expect(checklist.map(({ id, status }) => [id, status])).toEqual([["line.interest", "waiting"]]);
    expect(questions.map(({ ids }) => ids)).toEqual([["line.interest"]]);
  });

  it("compares no line of a return whose income does not add up", () => {
    const last = {
      form1040: { lines: { line1z: 90_000, line9: 190_000 } },
      entityCarryovers: { k1s: [{ entityName: "Lakeview Partners LP" }] },
    };
    const result = check({ last });
    expect(result.compared).toBe("sources_only");
    expect(result.whyNot).toContain("do not add up to its line 9");
    expect(result.questions).toEqual([
      {
        ids: ["form.k1.lakeview-partners"],
        ask:
          "Your 2024 return had Lakeview Partners LP (a K-1), and none for 2025 is here. Did you " +
          "still have a share in it in 2025?",
      },
    ]);
    expect(result.lines).toEqual([]);
    expect(check({ last: { form1040: { lines: { line9: undefined } } } }).whyNot).toMatch(
      /^The total/,
    );
    /* $10 is rounding. */
    const near = { form1040: { lines: { line1z: 90_000, line9: 90_010 } } };
    expect(asked({ last: near })).toEqual(["line.wages"]);
  });
});
