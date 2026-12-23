/* Each rule asks at its bar and not below it, and each reason to stay quiet holds. */

import { describe, expect, it } from "vitest";
import { makePartnershipK1FactKey } from "../../../src/facts";
import { yearOverYear } from "../../../src/yearOverYear/evaluate";
import { LINE_RULES } from "../../../src/yearOverYear/lines";
import { twoYears, type TwoYears } from "../../helpers/twoYears";

const asked = (years: TwoYears): string[] =>
  yearOverYear(twoYears(years)).questions.flatMap(({ ids }) => ids);
const notes = (years: TwoYears): string[] =>
  yearOverYear(twoYears(years)).notes.map(({ id }) => id);

type LastForm = keyof NonNullable<TwoYears["last"]>;

/* The rule, last year's line and amount, this year's line, the largest amount asked, the smallest not. */
const BARS: Array<[string, LastForm, string, number, string, number, number]> = [
  ["line.wages", "form1040", "line1z", 100_000, "form-1040.line.1z", 80_000, 80_001],
  ["line.wages", "form1040", "line1z", 20_000, "form-1040.line.1z", 15_000, 15_001],
  ["line.interest", "form1040", "line2b", 1_000, "form-1040.line.2b", 500, 501],
  ["line.dividends", "form1040", "line3b", 400, "form-1040.line.3b", 100, 101],
  ["line.tax_exempt_interest", "form1040", "line2a", 500, "form-1040.line.2a", 0, 1],
  ["line.ira", "form1040", "line4b", 10_000, "form-1040.line.4a", 5_000, 5_001],
  ["line.pension", "form1040", "line5b", 10_000, "form-1040.line.5a", 7_500, 7_501],
  ["line.social_security", "form1040", "line6a", 20_000, "form-1040.line.6a", 18_000, 18_001],
  ["line.alimony_received", "schedule1", "line2a", 500, "schedule-1.0.line.2a", 0, 1],
  ["line.other_income", "schedule1", "line8z", 500, "schedule-1.0.line.9", 0, 1],
  ["line.farm", "schedule1", "line6", -500, "schedule-1.0.line.6", 0, -1],
  ["line.hsa", "schedule1", "line13", 500, "schedule-1.1.line.13", 0, 1],
  ["line.ira_deduction", "schedule1", "line20", 500, "schedule-1.1.line.20", 0, 1],
  ["line.se_plan", "schedule1", "line16", 500, "schedule-1.1.line.16", 0, 1],
  ["line.se_health", "schedule1", "line17", 500, "schedule-1.1.line.17", 0, 1],
  ["line.student_loan", "schedule1", "line21", 500, "schedule-1.1.line.21", 0, 1],
  ["line.alimony_paid", "schedule1", "line19a", 500, "schedule-1.1.line.19a", 0, 1],
  ["line.education_credit", "schedule3", "line3", 100, "schedule-3.0.line.3", 0, 1],
  ["line.estimated_tax", "form1040", "line26", 1_000, "form-1040.line.26", 500, 501],
  ["line.withholding", "form1040", "line25d", 9_000, "form-1040.line.25d", 6_000, 6_001],
];
/* The same for the lines that read a stated fact. */
const FACT_BARS: Array<[string, string, number, string, number | undefined, number]> = [
  ["line.mortgage_interest", "line8a", 10_000, "mortgage.interest_form_1098", 7_500, 7_501],
  ["line.real_estate_tax", "line5b", 10_000, "state_local_tax.real_estate", 7_500, 7_501],
  ["line.gifts_cash", "line11", 500, "charitable.cash", undefined, 1],
  ["line.gifts_property", "line12", 500, "charitable.noncash", undefined, 1],
];

describe("a line that fell", () => {
  it.each(BARS)("%s asks at its bar", (id, form, line, prior, fieldId, asks, quiet) => {
    const withheld = id === "line.withholding";
    const years = (current: number): TwoYears => ({
      /* A withholding rate needs the same wages in both years. */
      last:
        form === "form1040"
          ? { form1040: { lines: { [line]: prior, ...(withheld ? { line1z: 60_000 } : {}) } } }
          : { [form]: { [line]: prior } },
      lines: { [fieldId]: current, ...(withheld ? { "form-1040.line.1z": 60_000 } : {}) },
    });
    expect(asked(years(asks))).toEqual([id]);
    expect(asked(years(quiet))).toEqual([]);
  });

  it.each(FACT_BARS)("%s asks at its bar", (id, line, prior, key, asks, quiet) => {
    const years = (current: number | undefined): TwoYears => ({
      last: { form1040: { itemized: true, lines: {} }, scheduleA: { [line]: prior } },
      facts: current === undefined ? [] : [["deductions", key, current]],
      info: { useItemizedDeductions: true },
    });
    expect(asked(years(asks))).toEqual([id]);
    expect(asked(years(quiet))).toEqual([]);
  });

  it("has a row above for each rule", () => {
    const tested = new Set([...BARS, ...FACT_BARS].map(([id]) => id));
    expect(Object.keys(LINE_RULES).filter((id) => !tested.has(id))).toEqual([]);
  });

  it.each<[string, object, NonNullable<TwoYears["facts"]>]>([
    ["line.hsa", { line13: 4_000 }, [["hsa", "hsa.own_contributions", 0]]],
    [
      "line.ira_deduction",
      { line20: 7_000 },
      [["retirement", "retirement.traditional_ira.taxpayer", { contributions: 0 }]],
    ],
    ["line.student_loan", { line21: 900 }, [["education", "lender.a.student_loan_interest", 900]]],
  ])("a stated answer settles %s, 0 included", (id, schedule1, facts) => {
    expect(asked({ last: { schedule1 } })).toEqual([id]);
    expect(asked({ last: { schedule1 }, facts })).toEqual([]);
  });

  it.each<[string, object, [string, string, unknown]]>([
    ["line.gifts_cash", { line11: 3_000 }, ["deductions", "charitable.cash", 0]],
    ["line.gifts_property", { line12: 800 }, ["deductions", "charitable.noncash", 0]],
    ["line.mortgage_interest", { line8a: 9_000 }, ["d", "mortgage.interest_form_1098", 0]],
    ["line.real_estate_tax", { line5b: 9_000 }, ["d", "state_local_tax.real_estate", 0]],
  ])("a stated 0 settles %s", (id, scheduleA, stated) => {
    const last = { form1040: { itemized: true }, scheduleA };
    const info = { useItemizedDeductions: true };
    expect(asked({ last, info })).toEqual([id]);
    expect(asked({ last, info, facts: [stated] })).toEqual([]);
  });

  it("never asks about a rise, or about a gain that is gone", () => {
    const last = { form1040: { lines: { line1z: 50_000, line2b: 200, line7: 90_000 } } };
    const lines = { "form-1040.line.1z": 95_000, "form-1040.line.2b": 9_000 };
    expect(asked({ last, lines })).toEqual([]);
  });
});

const w2 = (name: string, box1: number, ein = "00-0000101"): [string, string, unknown] => [
  "wages",
  `employer.${name.toLowerCase().replaceAll(" ", "-")}`,
  { employerName: name, employerEin: ein, box1, box2: 0 },
];
const interest = (payerName: string, amount: number) => ({ payerName, amount });

describe("who paid the taxpayer", () => {
  const banks = {
    form1040: { lines: { line2b: 3_000 } },
    recurringSources: {
      interestPayers: [
        { name: "First Prairie Bank, N.A.", amount: 1_840 },
        { name: "Harbor Ridge", amount: 700 },
        { name: "Harbor Ridge", amount: 445 },
        { name: "Tiny Savings Bank", amount: 15 },
      ],
    },
  };

  it("asks about a missing form, once, and names the new payer beside it", () => {
    const years: TwoYears = {
      last: banks,
      lines: { "form-1040.line.2b": 1_145 },
      info: {
        interestPayers: [
          interest("HARBOR RIDGE BROKERAGE LLC", 1_145),
          interest("Crestline Bank", 9),
        ],
      },
    };
    const result = yearOverYear(twoYears(years));
    expect(result.questions.map(({ ids }) => ids)).toEqual([
      ["form.investment.first-prairie-bank"],
    ]);
    expect(result.questions[0]!.ask).toBe(
      "Your 2024 return had First Prairie Bank, N.A. ($1,840 of interest), and nothing from them is " +
        "in for 2025; new in 2025: Crestline Bank. Is a form still coming, did it end, or did a new " +
        "one replace it?",
    );
    expect(result.checklist.map(({ name, status }) => [name, status])).toEqual([
      ["First Prairie Bank, N.A.", "waiting"],
      ["Harbor Ridge", "in"],
      ["Tiny Savings Bank", "not_expected"],
    ]);
    expect(result.notes.map(({ id }) => id)).toContain("note.small_source");
  });

  it("asks about a second account when half of a payer's interest is gone", () => {
    const years = (amount: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: {
          interestPayers: [
            { name: "Harbor Ridge", amount: 1_500 },
            { name: "Harbor Ridge", amount: 500 },
          ],
        },
      },
      lines: { "form-1040.line.2b": amount },
      info: { interestPayers: [interest("Harbor Ridge", amount)] },
    });
    /* One form where there were two: a third gone is more than the rates explain. */
    expect(asked(years(1_400))).toEqual(["form.investment.harbor-ridge.interest_fell"]);
    expect(asked(years(1_401))).toEqual([]);
  });

  it("asks when half is gone from one account, and takes a form with no taxable amount as in", () => {
    const years = (amount: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: { interestPayers: [{ name: "Harbor Ridge", amount: 2_000 }] },
      },
      lines: { "form-1040.line.2b": amount },
      facts: [
        ["investment_income", "account.a.interest", { payerName: "Harbor Ridge", box8: 900 }],
      ],
      info: { interestPayers: amount > 0 ? [interest("Harbor Ridge", amount)] : [] },
    });
    expect(asked(years(1_001))).toEqual([]);
    for (const amount of [1_000, 0]) {
      expect(asked(years(amount))).toEqual(["form.investment.harbor-ridge.interest_fell"]);
    }
  });

  it("takes an account that moved to a new payer during the year as whole", () => {
    const years = (moved: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: { interestPayers: [{ name: "Harbor Ridge", amount: 2_000 }] },
      },
      lines: { "form-1040.line.2b": 800 + moved },
      info: {
        interestPayers: [interest("Harbor Ridge", 800), interest("Crestline Bank", moved)],
      },
    });
    const fell = ["form.investment.harbor-ridge.interest_fell"];
    expect(asked(years(201))).toEqual([]);
    expect(asked(years(200))).toEqual(fell);
    /* A K-1's row of Schedule B is no new payer. */
    const k1: [string, string, unknown] = [
      "k1",
      makePartnershipK1FactKey("crestline"),
      { form: "1065", entityName: "Crestline Bank", entityEin: "00-0000103", boxes: [] },
    ];
    expect(asked({ ...years(900), facts: [k1] })).toEqual(fell);
  });

  it("asks about a second form when half of what a custodian or an employer paid is gone", () => {
    const years = (box1: number): TwoYears => ({
      last: {
        form1040: { lines: { line1z: 90_000, line5b: 40_000 } },
        recurringSources: {
          w2Employers: [{ name: "Old Mill Co", amount: 90_000 }],
          retirementPayers: [
            { name: "Prairie Custody", amount: 25_000 },
            { name: "Prairie Custody", amount: 15_000 },
          ],
        },
      },
      lines: { "form-1040.line.1z": 2 * box1, "form-1040.line.5a": box1 },
      facts: [
        w2("Old Mill", 2 * box1),
        ["retirement", "payer.a.distributions.code-7", { payerName: "Prairie Custody", box1 }],
      ],
    });
    expect(asked(years(20_000))).toEqual([
      "form.wages.old-mill.fell",
      "form.retirement.prairie-custody.fell",
    ]);
    expect(asked(years(46_000))).toEqual([]);
  });

  it("asks for the second W-2 when both spouses work for one employer", () => {
    const years = (...rows: number[]): TwoYears => ({
      last: {
        form1040: { lines: { line1z: 160_000 } },
        recurringSources: {
          w2Employers: rows.map((amount) => ({ name: "Old Mill Co", amount })),
        },
      },
      lines: { "form-1040.line.1z": 100_000 },
      facts: [w2("Old Mill", 100_000)],
    });
    expect(asked(years(100_000, 60_000))).toEqual(["form.wages.old-mill.fell"]);
    /* One W-2 in both years: the pay fell, and nothing is missing. */
    expect(asked(years(160_000))).toEqual([]);
  });

  it("takes a new job for the old one while the wages hold", () => {
    const last = {
      form1040: { lines: { line1z: 60_000 } },
      recurringSources: { w2Employers: [{ name: "Old Mill Co", amount: 60_000 }] },
    };
    const years = (box1: number): TwoYears => ({
      last,
      facts: [w2("New Mill Works", box1)],
      lines: { "form-1040.line.1z": box1 },
    });
    expect(asked(years(61_000))).toEqual([]);
    expect(notes(years(61_000))).toContain("note.job_change");
    expect(asked(years(30_000))).toEqual(["form.wages.old-mill"]);
    /* Both W-2s of the year are in: the old employer paid less, and nothing is missing. */
    const both = {
      ...years(61_000),
      facts: [w2("New Mill Works", 30_000), w2("Old Mill", 20_000, "00-0000102")],
    };
    expect(asked(both)).toEqual([]);
  });

  it("matches on the EIN first, and never two different ones", () => {
    const last = {
      form1040: { lines: { line1z: 60_000 } },
      recurringSources: { w2Employers: [{ name: "Old Mill", amount: 60_000, ein: "00-0000101" }] },
    };
    const lines = { "form-1040.line.1z": 40_000 };
    expect(asked({ last, lines, facts: [w2("Renamed Works", 40_000)] })).toEqual([]);
    expect(asked({ last, lines, facts: [w2("Old Mill", 40_000, "00-0000102")] })).toEqual([
      "form.wages.old-mill",
    ]);
  });

  it.each<[string, TwoYears]>([
    [
      "a K-1 marked final",
      {
        last: {
          entityCarryovers: { k1s: [{ entityName: "Lakeview LP", finalInPriorYear: true }] },
        },
      },
    ],
    [
      "a rollover",
      { last: { recurringSources: { retirementPayers: [{ name: "Old Plan", amount: 80_000 }] } } },
    ],
    [
      "child care once every child is 13",
      {
        last: {
          form1040: { dependents: [{ firstName: "Mia" }] },
          recurringSources: { childcareProviders: [{ name: "Oak Day Camp", amount: 900 }] },
        },
        facts: [
          ["dependents", "dependent.mia", { firstName: "Mia", lastName: "S", dob: "05/05/2011" }],
        ],
      },
    ],
    [
      "a rental that was sold",
      {
        last: { entityCarryovers: { rentals: [{ description: "Rental", address: "12 Oak St" }] } },
        facts: [["other", "business_property_sale.oak", { kind: "section_1250" }]],
      },
    ],
  ])("does not ask about %s", (_what, years) => {
    const result = yearOverYear(twoYears(years));
    expect(result.questions).toEqual([]);
    expect(result.checklist.map(({ status }) => status)).toEqual(["not_expected"]);
  });

  it("asks about a rental and a business that are gone in one question", () => {
    const last = {
      entityCarryovers: {
        rentals: [{ description: "Rental", address: "12 Oak St, Fresno, CA" }],
        businesses: [{ name: "Sample Tutoring" }],
      },
    };
    /* A business that sold a truck is not a business that was sold. */
    const facts: TwoYears["facts"] = [
      ["other", "business_property_sale.truck", { kind: "section_1245" }],
    ];
    const { questions } = yearOverYear(twoYears({ last, facts }));
    expect(questions).toHaveLength(1);
    expect(questions[0]!.ids).toEqual([
      "form.rental.12-oak-street",
      "form.business.sample-tutoring",
    ]);
  });
});

describe("a page that prints no name or address", () => {
  const rental = (street?: string): [string, string, unknown] => [
    "rental",
    `rental.property.${street ?? "masked"}`,
    street ? { address: { street } } : {},
  ];

  it("counts such a rental, after the ones with an address", () => {
    const rentals = [{ description: "Rental", address: "12 Oak St" }, { description: "Rental" }];
    const last = { entityCarryovers: { rentals } };
    expect(asked({ last, facts: [rental(), rental("12 Oak Street")] })).toEqual([]);
    expect(asked({ last, facts: [rental()] })).toEqual(["form.rental.12-oak-street"]);
  });

  /* Most sole proprietors have no business name: line C is blank, and line A says what they do. */
  it("matches a business with no name by its code", () => {
    const years = (code: string): TwoYears => ({
      last: {
        entityCarryovers: {
          businesses: [{ name: "", principalBusiness: "Graphic design", businessCode: "541430" }],
        },
      },
      facts: [
        [
          "self_employment",
          "business.a",
          { activity: "Freelance artist", code, grossReceipts: 9_000 },
        ],
      ],
    });
    expect(asked(years("541400"))).toEqual([]);
    expect(asked(years("722511"))).toEqual(["form.business.graphic-design"]);
  });
});

describe("the household", () => {
  const address = (state: string) => ({ form1040: { address: { state } } });

  it.each<[string, TwoYears, TwoYears]>([
    [
      "household.dependent.leo-sample",
      { last: { form1040: { dependents: [{ firstName: "Leo", lastName: "Sample" }] } } },
      {
        facts: [
          ["dependents", "dependent.leo", { firstName: "LEO", lastName: "S", dob: "05/05/2015" }],
        ],
      },
    ],
    ["household.state", { last: address("NV") }, { info: { caResidencyStatus: "part_year" } }],
    [
      "household.home",
      {
        last: { form1040: { itemized: true }, scheduleA: { line8a: 9_000, line5b: 4_000 } },
        facts: [
          ["d", "mortgage.interest_form_1098", 0],
          ["d", "state_local_tax.real_estate", 0],
        ],
        info: { useItemizedDeductions: true },
      },
      {
        facts: [
          ["d", "mortgage.interest_form_1098", 0],
          ["d", "state_local_tax.real_estate", 0],
          ["capital_gains", "real_estate_sale.home", {}],
        ],
      },
    ],
    [
      "household.employee",
      { last: { recurringSources: { hasHouseholdEmployee: true } } },
      { facts: [["household_employment", "employee.a.household_w2", {}]] },
    ],
    [
      "household.foreign_accounts",
      { last: { recurringSources: { hasForeignAccounts: true } } },
      { info: { hasForeignFinancialAccount: true } },
    ],
  ])("asks %s until it is explained", (id, years, explained) => {
    expect(asked(years)).toEqual([id]);
    expect(asked({ ...years, ...explained })).toEqual([]);
  });

  it("knows a dependent by the last four digits when the names differ", () => {
    const years = (ssn: string): TwoYears => ({
      last: { form1040: { dependents: [{ firstName: "Kate", ssn: "XXX-XX-0007" }] } },
      facts: [["dependents", "dependent.k", { firstName: "Katherine", ssn, dob: "05/05/2015" }]],
    });
    expect(asked(years("400-00-0007"))).toEqual([]);
    expect(asked(years("400-00-0008"))).toEqual(["household.dependent.kate"]);
  });
});

describe("what last year's return carries over", () => {
  it("asks when a stated amount contradicts the return, before anything else is settled", () => {
    const years = (stated: number): TwoYears => ({
      last: { charitableCarryover: { totalCarryover: 12_000 } },
      facts: [["deductions", "charitable.carryover", stated]],
      unsettled: true,
    });
    const [question] = yearOverYear(twoYears(years(0))).questions;
    expect(question!.ids).toEqual(["carry.charitable.carryover"]);
    expect(question!.ask).toBe(
      "Your 2024 return and your answers differ on gifts to charity not deducted yet ($12,000 on " +
        "the return, $0 from you). Which is right?",
    );
    expect(asked(years(11_901))).toEqual([]);
  });

  it("asks about IRA basis only once this year's basis is stated", () => {
    const years = (ira: object): TwoYears => ({
      last: { form8606Taxpayer: { line14: 6_500 } },
      facts: [["retirement", "retirement.traditional_ira.taxpayer", ira]],
    });
    expect(asked(years({ basisPriorYears: 0 }))).toEqual(["carry.ira_basis.taxpayer"]);
    expect(asked(years({ basisPriorYears: 6_500 }))).toEqual([]);
    expect(asked(years({}))).toEqual([]);
  });

  it("asks for a rental's held-back loss and depreciation", () => {
    const years = (rental: object): TwoYears => ({
      last: {
        entityCarryovers: {
          rentals: [
            {
              description: "Rental",
              address: "12 Oak St",
              suspendedPassiveLoss: 8_000,
              priorYearDepreciation: 5_000,
            },
          ],
        },
      },
      facts: [
        ["rental", "rental.property.oak", { address: { street: "12 Oak Street" }, ...rental }],
      ],
    });
    expect(asked(years({}))).toEqual([
      "carry.passive_loss.12-oak-street",
      "carry.depreciation.12-oak-street",
    ]);
    const stated = { priorYearUnallowedLoss: 8_000, expenses: { depreciationOrDepletion: 5_000 } };
    expect(asked(years(stated))).toEqual([]);
  });

  it("asks for California's Form 1099-G only when part of the refund can be income, applied to 2025 or not", () => {
    const years = (tax: number, facts: TwoYears["facts"] = []): TwoYears => ({
      last: {
        form1040: { itemized: true },
        scheduleA: { line5a: tax, line5d: tax, line5e: Math.min(tax, 10_000) },
        form540: { returnForm: "540", lines: { line97: 1_500, line98: 1_500 } },
      },
      facts,
    });
    expect(asked(years(9_000))).toEqual(["carry.state_refund"]);
    /* The limit cut the deduction by more than the refund. */
    expect(asked(years(11_500))).toEqual([]);
    const form1099G: [string, string, unknown] = ["other", "payer.ftb.1099g.a", { box2: 0 }];
    expect(asked(years(9_000, [form1099G]))).toEqual([]);
  });
});

describe("notes", () => {
  it("explains a new deduction method, a child of 17 and the result, and asks nothing", () => {
    const years: TwoYears = {
      last: {
        form1040: {
          itemized: true,
          dependents: [{ firstName: "Mia", lastName: "Sample" }],
          lines: {
            line1z: 90_000,
            line9: 90_000,
            line11: 90_000,
            line12: 30_100,
            line24: 9_000,
            line25d: 12_000,
          },
        },
      },
      lines: {
        "form-1040.line.1z": 90_000,
        "form-1040.line.11a": 90_000,
        "form-1040.line.12e": 31_500,
        "form-1040.line.24": 12_000,
        "form-1040.line.25d": 11_000,
      },
      facts: [
        [
          "dependents",
          "dependent.mia",
          { firstName: "Mia", lastName: "Sample", dob: "05/05/2008" },
        ],
      ],
    };
    const result = yearOverYear(twoYears(years));
    expect(result.questions).toEqual([]);
    expect(result.notes.map(({ id }) => id)).toEqual([
      "note.deduction_method",
      "note.child_turned_17.mia-sample",
      "note.result",
    ]);
    expect(result.notes[2]!.text).toBe(
      "Federal result: a refund of $3,000 for 2024, $1,000 owed for 2025. What moved it: total tax " +
        "up $3,000, tax withheld down $1,000. Total tax was 10% of income in 2024, 13.3% in 2025.",
    );
  });
});
