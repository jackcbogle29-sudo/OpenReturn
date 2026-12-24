/* Each line rule asks at its bar and not below it, and each reason to stay quiet holds. */

import { describe, expect, it } from "vitest";
import { makeMarketplaceCoverageFactKey, makePartnershipK1FactKey } from "../../../src/facts";
import { LINE_RULES } from "../../../src/yearOverYear/lines";
import { asked, check, type TwoYears } from "../../helpers/twoYears";

const notes = (years: TwoYears): string[] => check(years).notes.map(({ id }) => id);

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
  ["line.self_employment", "schedule1", "line3", 10_000, "schedule-1.0.line.3", 5_000, 5_001],
  ["line.self_employment", "schedule1", "line3", 4_000, "schedule-1.0.line.3", -1_000, -999],
  ["line.rent", "schedule1", "line5", 48_000, "schedule-1.0.line.5", 24_000, 24_001],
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
  ])("a stated 0 settles %s, and the CPA sees it", (id, scheduleA, stated) => {
    const last = { form1040: { itemized: true }, scheduleA };
    const info = { useItemizedDeductions: true };
    expect(asked({ last, info })).toEqual([id]);
    expect(asked({ last, info, facts: [stated] })).toEqual([]);
    expect(notes({ last, info, facts: [stated] })).toContain(`note.on_file.${id}`);
  });

  it("notes gifts that fell by half", () => {
    const last = { form1040: { itemized: true }, scheduleA: { line11: 18_000 } };
    const years = (gifts: number): TwoYears => ({
      last,
      facts: [["deductions", "charitable.cash", gifts]],
      info: { useItemizedDeductions: true },
    });
    const { questions, notes: seen } = check(years(200));
    expect(questions).toEqual([]);
    expect(seen.map(({ text }) => text)).toContain(
      "Gifts to charity by cash, check or card: $18,000 in 2024, $200 in 2025. Not asked: an " +
        "answer or a form for it is on file.",
    );
    expect(notes(years(9_001))).not.toContain("note.on_file.line.gifts_cash");
  });

  const INTEREST = "mortgage.interest_form_1098";
  const TAX = "state_local_tax.real_estate";
  it.each([
    ["line.mortgage_interest", { [INTEREST]: 0, [TAX]: 8_000 }],
    ["line.real_estate_tax", { [INTEREST]: 9_000, [TAX]: 0 }],
    ["household.home", { [INTEREST]: 0, [TAX]: 0 }],
  ])("asks %s when a stated 0 does not fit the rest of the home", (id, stated) => {
    const last = { form1040: { itemized: true }, scheduleA: { line8a: 9_000, line5b: 8_000 } };
    const facts = Object.entries(stated).map(([key, value]) => [
      "d",
      key,
      value,
    ]) as TwoYears["facts"];
    const info = { useItemizedDeductions: true };
    expect(asked({ last, facts, info })).toEqual([id]);
    const sale: [string, string, unknown] = ["capital_gains", "real_estate_sale.home", {}];
    expect(asked({ last, facts: [...facts!, sale], info })).toEqual([]);
  });

  it("asks for the January payment until there is one payment for each quarter", () => {
    const years = (count: number, paid: number): TwoYears => ({
      last: { form1040: { lines: { line26: 100_000 } } },
      lines: { "form-1040.line.26": paid },
      facts: [1, 2, 3, 4]
        .slice(0, count)
        .map((quarter) => ["estimated_payments", `estimated_tax.payment.q${quarter}`, {}]),
    });
    const [question] = check(years(3, 75_000)).questions;
    expect(question).toEqual({
      ids: ["line.estimated_tax"],
      ask:
        "Estimated tax payments: $100,000 in 2024, $75,000 in 2025. The last payment for 2025 was " +
        "due in January 2026. Is a payment missing here?",
    });
    expect(asked(years(3, 80_000))).toEqual(["line.estimated_tax"]);
    expect(asked(years(3, 80_001))).toEqual([]);
    /* With none on file, line 26 is last year's refund, which varies. */
    expect(asked(years(0, 75_000))).toEqual([]);
    expect(asked(years(4, 75_000))).toEqual([]);
  });

  it("asks nothing of a loss that shrinks or turns into a profit: it is more income", () => {
    const years = (rent: number, profit: number): TwoYears => ({
      last: { schedule1: { line3: -9_000, line5: -27_000 } },
      lines: { "schedule-1.0.line.5": rent, "schedule-1.0.line.3": profit },
    });
    expect(asked(years(-5_000, -1_000))).toEqual([]);
    expect(asked(years(3_000, 3_500))).toEqual([]);
  });

  it("asks about the rent, and not about a K-1, which shows its own income", () => {
    const years = (entities: object): TwoYears => ({
      last: { schedule1: { line5: 48_000 }, entityCarryovers: entities },
      lines: { "schedule-1.0.line.5": -29_000 },
      facts: [
        ["rental", "rental.property.oak", { address: { street: "12 Oak St" } }],
        [
          "k1",
          makePartnershipK1FactKey("lakeview"),
          { form: "1065", entityName: "Lakeview LP", entityEin: "00-0000103", boxes: [] },
        ],
      ],
    });
    const rentals = [{ description: "Rental", address: "12 Oak St" }];
    const k1s = [{ entityName: "Lakeview LP" }];
    expect(asked(years({ rentals }))).toEqual(["line.rent"]);
    expect(asked(years({ rentals, k1s }))).toEqual(["line.rent"]);
    expect(asked(years({ k1s }))).toEqual([]);
  });

  it("asks for Form 1095-A after a year with Marketplace insurance", () => {
    const form: [string, string, unknown] = [
      "health_coverage",
      makeMarketplaceCoverageFactKey("covered-ca", "1"),
      {},
    ];
    for (const last of [
      { schedule3: { line9: 2_400 } },
      { recurringSources: { formsPresent: ["1040", "8962"] } },
    ]) {
      expect(asked({ last })).toEqual(["household.marketplace"]);
      expect(asked({ last, facts: [form] })).toEqual([]);
    }
  });

  it("takes no rate from a year with more withheld than was paid", () => {
    const years = (withheld: number): TwoYears => ({
      last: { form1040: { lines: { line1z: 212_300, line25d: withheld } } },
      lines: { "form-1040.line.1z": 220_000, "form-1040.line.25d": 40_000 },
    });
    expect(asked(years(387_750))).toEqual([]);
    expect(asked(years(87_750))).toEqual(["line.withholding"]);
  });

  it("asks nothing more about withholding when the pay fell", () => {
    const last = { form1040: { lines: { line1z: 100_000, line25d: 20_000 } } };
    const years = (wages: number): TwoYears => ({
      last,
      lines: { "form-1040.line.1z": wages, "form-1040.line.25d": 5_000 },
    });
    expect(asked(years(60_000))).toEqual(["line.wages"]);
    expect(asked(years(100_000))).toEqual(["line.withholding"]);
  });

  /* Line 25d holds $900 of extra Medicare tax too, which is on no form that they can look at. */
  it("names the tax withheld by the form and box that show it", () => {
    const [question] = check({
      last: { form1040: { lines: { line1z: 260_000, line4b: 40_000, line25d: 60_000 } } },
      lines: {
        "form-1040.line.1z": 260_000,
        "form-1040.line.4b": 40_000,
        "form-1040.line.25d": 10_100,
      },
      facts: [
        ["wages", "employer.oak", { employerName: "Oak Labs", box1: 260_000, box2: 5_200 }],
        [
          "retirement",
          "payer.elm.distributions.a",
          { payerName: "Elm Trust", box1: 40_000, box4: 4_000 },
        ],
      ],
    }).questions;
    expect(question!.ask).toBe(
      "Federal tax withheld: at the 2024 rate it would be about $60,000 for 2025, and here it is " +
        "$5,200 on the W-2 from Oak Labs (box 2) and $4,000 on the 1099-R from Elm Trust (box 4). " +
        "Does that match your forms?",
    );
  });

  it("takes a loss after a profit as a line that is still there", () => {
    const last = { schedule1: { line6: 5_000, line8z: 5_000 } };
    const lines = { "schedule-1.0.line.6": -6_000, "schedule-1.0.line.9": -6_000 };
    expect(asked({ last, lines })).toEqual([]);
  });

  it("never asks about a rise, or about a gain that is gone", () => {
    const last = { form1040: { lines: { line1z: 50_000, line2b: 200, line7: 90_000 } } };
    const lines = { "form-1040.line.1z": 95_000, "form-1040.line.2b": 9_000 };
    expect(asked({ last, lines })).toEqual([]);
  });
});
