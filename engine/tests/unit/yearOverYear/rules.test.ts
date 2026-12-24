/* The household, the carryovers and the notes: each rule asks, and each reason to stay quiet holds. */

import { describe, expect, it } from "vitest";
import { asked, check, type TwoYears } from "../../helpers/twoYears";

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
      "household.state",
      { last: address("CA"), info: { homeAddressState: "NV", caResidencyStatus: "nonresident" } },
      { info: { homeAddressState: "NV", caResidencyStatus: "part_year" } },
    ],
    [
      "household.state",
      {
        last: { form1040: { address: undefined }, form540: { returnForm: "540", lines: {} } },
        info: { homeAddressState: "NV" },
      },
      { info: { homeAddressState: "CA" } },
    ],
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

describe("notes", () => {
  it("explains a new deduction method, a child of 17 and the result, and asks nothing", () => {
    const LINES_2024 = {
      line1z: 90_000,
      line9: 90_000,
      line11: 90_000,
      line12: 30_100,
      line24: 9_000,
      line25d: 12_000,
    };
    const years: TwoYears = {
      last: {
        form1040: {
          itemized: true,
          dependents: [{ firstName: "Mia", lastName: "Sample" }],
          lines: LINES_2024,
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
    const result = check(years);
    expect(result.questions).toEqual([]);
    expect(result.notes.map(({ id }) => id)).toEqual([
      "note.deduction_method",
      "note.child_turned_17.mia-sample",
      "note.result",
    ]);
    /* At a high income either credit can be 0, so it says what can be. */
    expect(result.notes[1]!.text).toBe(
      "Mia turned 17 in 2025. The child tax credit ends at that age, and a credit of up to $500 " +
        "for other dependents can take its place. A high income lowers both.",
    );
    /* The page prints a refund of $700, so a payment was not read, and no result is told. */
    years.last!.form1040 = { ...years.last!.form1040, lines: { ...LINES_2024, line34: 700 } };
    expect(check(years).notes.map(({ id }) => id)).not.toContain("note.result");
    expect(result.notes[2]!.text).toBe(
      "Federal result: a refund of $3,000 for 2024, $1,000 owed for 2025. What moved it: total tax " +
        "up $3,000, tax withheld down $1,000. Total tax was 10% of income in 2024, 13.3% in 2025.",
    );
  });

  it("tells the CPA that a couple's community income may need Form 8958", () => {
    const years = (state: string, rest: TwoYears = {}, status = "married_filing_jointly") => ({
      last: { form1040: { filingStatus: status, address: { state } } },
      ...rest,
    });
    const told = (one: TwoYears) =>
      check(one).notes.filter(({ id }) => id === "note.community_property");
    expect(told(years("CA")).map(({ text }) => text)).toEqual([
      "The 2024 return was joint, one of the two is not on this one, and California is a community " +
        "property state: each is taxed on half of what both earned until the community ended (Form " +
        "8958). It ends on the day the two separated for good. That day is not on file, so ask for " +
        "it: one before 2025 changes little here.",
    ]);
    expect(told(years("TX"))[0]!.text).toContain("at the latest with the divorce");
    /* Another state, no joint return last year, and a surviving spouse. */
    expect(told(years("OH"))).toEqual([]);
    expect(told(years("CA", {}, "single"))).toEqual([]);
    const widowed = { info: { filingStatus: "qualifying_surviving_spouse" } } as TwoYears;
    expect(told(years("CA", widowed))).toEqual([]);
    /* A fact on file settles it. */
    for (const key of [
      "community_property.item.wages",
      "community_property.spouses_living_apart_rules",
      "filing_status.lived_apart_from_spouse_all_year",
    ]) {
      const value = key.includes("item") ? { line: "wages", total: 1 } : true;
      expect(told(years("CA", { facts: [["other", key, value]] }))).toEqual([]);
    }
  });
});
