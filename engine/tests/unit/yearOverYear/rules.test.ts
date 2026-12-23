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
