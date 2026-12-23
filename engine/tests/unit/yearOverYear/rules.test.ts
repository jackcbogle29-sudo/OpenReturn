/* The household, the carryovers and the notes: each rule asks, and each reason to stay quiet holds. */

import { describe, expect, it } from "vitest";
import { yearOverYear } from "../../../src/yearOverYear/evaluate";
import { twoYears, type TwoYears } from "../../helpers/twoYears";

const asked = (years: TwoYears): string[] =>
  yearOverYear(twoYears(years)).questions.flatMap(({ ids }) => ids);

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
