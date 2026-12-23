/* What last year's return carries into this one: each question, what it asks, and what settles it. */

import { describe, expect, it } from "vitest";
import { makePartnershipK1FactKey } from "../../../src/facts";
import { yearOverYear } from "../../../src/yearOverYear/evaluate";
import { twoYears, type TwoYears } from "../../helpers/twoYears";

const questionsOf = (years: TwoYears) => yearOverYear(twoYears(years)).questions;
const asked = (years: TwoYears): string[] => questionsOf(years).flatMap(({ ids }) => ids);

describe("what last year's return carries over", () => {
  it("asks when a stated amount contradicts the return, before anything else is settled", () => {
    const years = (stated: number): TwoYears => ({
      last: { charitableCarryover: { totalCarryover: 12_000 } },
      facts: [["deductions", "charitable.carryover", stated]],
      unsettled: true,
    });
    const [question] = questionsOf(years(0));
    expect(question!.ids).toEqual(["carry.charitable.carryover"]);
    expect(question!.ask).toBe(
      "Your 2024 return and your answers differ on gifts to charity not deducted yet ($12,000 on " +
        "the return, $0 from you). Which is right?",
    );
    expect(asked(years(11_901))).toEqual([]);
  });

  it("asks about a share of a joint amount that is more than the whole", () => {
    const years = (share: number): TwoYears => ({
      last: {
        form1040: { filingStatus: "married_filing_jointly", lines: { line15: 50_000 } },
        scheduleD: { line7: 0, line15: -8_000, line16: -8_000, line21: -3_000 },
      },
      facts: [["capital_gains", "capital_gains.long_term_loss_carryover", share]],
    });
    const whole = 5_000;
    expect(asked(years(whole))).toEqual([]);
    expect(asked(years(0))).toEqual([]);
    expect(asked(years(whole + 100))).toEqual(["carry.capital_gains.long_term_loss_carryover"]);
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
    const years = (rental: object, filingStatus = "single"): TwoYears => ({
      last: {
        form1040: { filingStatus },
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
      "carry.passive_loss.rental.12-oak-street",
      "carry.depreciation.rental.12-oak-street",
    ]);
    const stated = { priorYearUnallowedLoss: 8_000, expenses: { depreciationOrDepletion: 5_000 } };
    expect(asked(years(stated))).toEqual([]);
    const lossOf = (filingStatus?: string) =>
      questionsOf(years({}, filingStatus)).find(({ ids }) => ids[0]!.includes("passive_loss"))!.ask;
    expect(lossOf()).toContain("Is $8,000 still the amount to carry into 2025?");
    expect(lossOf("married_filing_jointly")).toContain("How much of it is yours to carry");
  });

  it("keeps the held-back losses of a rental and a K-1 of one name apart", () => {
    const entityName = "12 Oak Street";
    const k1 = { form: "1065", entityName, entityEin: "00-0000103", boxes: [] };
    const years: TwoYears = {
      last: {
        entityCarryovers: {
          rentals: [{ description: "Rental", address: entityName, suspendedPassiveLoss: 9_000 }],
          k1s: [{ entityName, entityType: "1065", suspendedPassiveLoss: 30_000 }],
        },
      },
      facts: [
        ["rental", "rental.property.oak", { address: { street: entityName } }],
        ["k1", makePartnershipK1FactKey("oak"), k1],
      ],
    };
    expect(asked(years)).toEqual([
      "carry.passive_loss.k1.12-oak-street",
      "carry.passive_loss.rental.12-oak-street",
    ]);
  });

  it("asks about California's refund, with a Form 1099-G or not, only when part of it can be income", () => {
    const years = (
      tax: number,
      facts: TwoYears["facts"] = [],
      filingStatus = "single",
    ): TwoYears => ({
      last: {
        form1040: { itemized: true, filingStatus },
        scheduleA: { line5a: tax, line5d: tax, line5e: Math.min(tax, 10_000) },
        form540: { returnForm: "540", lines: { line97: 1_500 } },
      },
      facts,
    });
    const [question] = questionsOf(years(9_000));
    expect(question!.ids).toEqual(["carry.state_refund"]);
    expect(question!.ask).toBe(
      "Your 2024 California return shows a refund of $1,500 of tax that you deducted. Did you get it " +
        "in 2025, or have put toward your 2025 tax? Part of it may be income, with or without a Form 1099-G.",
    );
    /* The limit cut the deduction by more than the refund. */
    expect(asked(years(11_500))).toEqual([]);
    const form1099G: [string, string, unknown] = ["other", "payer.ftb.1099g.a", { box2: 0 }];
    expect(asked(years(9_000, [form1099G]))).toEqual([]);
    /* After a divorce each has a part of the joint refund. */
    const [split] = questionsOf(years(9_000, [], "married_filing_jointly"));
    expect(split!.ask).toContain("How much of it did you get in 2025");
  });

  it("asks for this filer's part of a joint return with a former spouse, once", () => {
    const people = {
      filingStatus: "married_filing_jointly",
      taxpayer: { firstName: "Robin" },
      spouse: { firstName: "Alex" },
    };
    const years = (spouseFirstName: string, facts: TwoYears["facts"] = []): TwoYears => ({
      last: { form1040: people, charitableCarryover: { totalCarryover: 12_000 } },
      facts,
      info: { filingStatus: "married_filing_jointly", spouseFirstName },
    });
    const { questions, notes } = yearOverYear(twoYears(years("Dana")));
    expect(questions).toEqual([
      {
        ids: ["household.joint_split"],
        ask:
          "Your 2024 return was joint with Alex, who is not on this one, so only your own part of this " +
          "amount belongs here: gifts to charity not deducted yet ($12,000). How much of it is yours? " +
          '"Not sure" is a fine answer. If Alex is here under another name, all of it is yours.',
      },
    ]);
    expect(notes.map(({ text }) => text)).toContain(
      "The 2024 return was joint and one of the two is not on this one, so the lines are not compared.",
    );
    expect(asked(years("Alex"))).toEqual([]);
    /* An answer about one amount holds when another is asked for later. */
    const notSure = { outcome: "not_sure", prior: null, current: null };
    expect(
      asked(years("Dana", [["other", "year_over_year.household.joint_split", notSure]])),
    ).toEqual([]);
  });

  it("does not trust a list of payers that adds up to more than its line, and skips a row with no name", () => {
    const years = (interestPayers: unknown[]): TwoYears => ({
      last: { form1040: { lines: { line2b: 1_000 } }, recurringSources: { interestPayers } },
      lines: { "form-1040.line.2b": 1_000 },
    });
    const bank = { name: "First Prairie Bank", amount: 1_000 };
    expect(yearOverYear(twoYears(years([bank]))).whyNot).toBeNull();
    expect(yearOverYear(twoYears(years([bank, { ...bank, amount: 700 }]))).whyNot).toContain(
      "add up to $1,700, more than its $1,000 of interest",
    );
    const { checklist } = yearOverYear(twoYears(years([bank, "Lakeside CU"])));
    expect(checklist.map(({ name }) => name)).toEqual(["First Prairie Bank"]);
  });
});
