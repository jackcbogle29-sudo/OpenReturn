/*
 * A partnership's Schedule K-3 on a whole return (1116/k3Sources.ts). Single,
 * wages $500,000, the standard deduction $15,750, one fund K-1. Every figure
 * is worked by hand from the Form 1116 and Form 6251 instructions; the 2025
 * single tax is 57,231 + 35% of the ordinary income above 250,525.
 */

import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src";
import {
  FOREIGN_TAX_CREDIT_KEYS,
  PRIOR_YEAR_KEYS,
  isK1FactKey,
  isK1HoldingFactKey,
  isW2FactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeTaxNotCreditableKey,
  type K1HoldingFactValue,
  type K1ScheduleK3,
  type PartnershipK1FactValue,
  type W2FactValue,
} from "../../src/facts";
import type { TaxFactRow } from "../../src/facts/rows";
import { form1116Set, type Form1116Set } from "../../src/federal/1116/copies";
import { cadsuaneScenario } from "../scenarios/synthetic/cadsuane";
import { elaidaScenario } from "../scenarios/synthetic/elaida";
import { nisaoScenario } from "../scenarios/synthetic/nisao";
import { tamScenario } from "../scenarios/synthetic/tam";

const FUND = makePartnershipK1FactKey("amador");
const LINE_41 = "schedule-e.1.line.41_total_income_or_loss";
const CREDIT = "schedule-3.0.line.1";

const row = (category: string, key: string, value: unknown): TaxFactRow => ({
  id: `f-${key}`,
  userId: "schedule-k3-test",
  taxYear: 2025,
  category,
  key,
  value,
  sourceNote: "made up for this test",
  createdAt: "2026-12-23T00:00:00Z",
});

type Fund = Partial<PartnershipK1FactValue>;

/* The fund's K-1 and the owner's answers: an investor with less than 10%. */
const fundFacts = (k1: Fund, holding: K1HoldingFactValue = {}): TaxFactRow[] => [
  row("k1", FUND, {
    form: "1065",
    entityName: "Amador Fund LP",
    entityEin: "00-0001066",
    partnerType: "limited",
    profitPercent: 1,
    capitalPercent: 1,
    scheduleK3Attached: true,
    boxes: [
      { box: "5", amount: 10000 },
      { box: "21", amount: 800 },
    ],
    ...k1,
  }),
  row("k1", makeK1HoldingFactKey("amador"), {
    owner: "taxpayer",
    materiallyParticipated: false,
    netIncomeSource: "none",
    allInvestmentAtRisk: true,
    partnershipBasisAtStart: 50000,
    californiaInterestAdjustment: 0,
    ...holding,
  }),
];

/* What Form 1116 asks every filer: no tax that is not creditable, no carryover, no loss account. */
const creditAnswers = [
  row("foreign", FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable, false),
  row("other", PRIOR_YEAR_KEYS.foreignTaxCarryoverPassive, 0),
  row("other", PRIOR_YEAR_KEYS.foreignLossAccounts, false),
];

/* Cadsuane without her own K-1s, her wages at $500,000. */
const single = cadsuaneScenario.facts
  .filter(({ key }) => !isK1FactKey(key) && !isK1HoldingFactKey(key))
  .map((fact) =>
    isW2FactKey(fact.key)
      ? { ...fact, value: { ...(fact.value as W2FactValue), box1: 500000, box5: 500000 } }
      : fact,
  );

function run(facts: TaxFactRow[], decisions = cadsuaneScenario.decisions) {
  const result = evaluateScenario({
    filing: { id: "schedule-k3", taxYear: 2025 },
    facts,
    decisions,
    authEmail: null,
  });
  const fields = [...result.forms.values()].flatMap((form) => form.fields);
  const values: Record<string, unknown> = Object.fromEntries(
    fields.flatMap(({ fieldId, result: found }) => (found.ok ? [[fieldId, found.value]] : [])),
  );
  return {
    values,
    info: result.filingInfo,
    pending: pendingInputs(result).pendingFacts,
    files: (formId: string) => {
      const mustFile = result.forms.get(formId)?.mustFile;
      return mustFile?.ok === true && mustFile.value === true;
    },
    gap: (fieldId: string) => {
      const found = fields.find((field) => field.fieldId === fieldId)?.result;
      return found?.ok === false && found.unsupported === true ? found.reason : undefined;
    },
    line: (name: string) => values[`form-1116.${name}`],
  };
}

const withFund = (k1: Fund, holding?: K1HoldingFactValue) =>
  run([...single, ...creditAnswers, ...fundFacts(k1, holding)]);

const canada = (interest: number, foreignTax: number, more: Partial<K1ScheduleK3> = {}) => ({
  foreignIncome: [{ country: "Canada", interest, foreignTax }],
  otherParts: false,
  ...more,
});

const INTEREST_ONLY = [{ box: "5", amount: 10000 }];

describe("one country: $8,000 of the fund's $10,000 interest is Canadian", () => {
  it("a $300 tax takes the election: the schedule is a qualified payee statement", () => {
    const elected = withFund({ scheduleK3: canada(8000, 300) });
    expect(elected.files("form-1116")).toBe(false);
    expect(elected.values[CREDIT]).toBe(300);
    expect(elected.pending).toEqual([]);
  });

  it("an $800 tax files Form 1116, and the net investment income tax stays", () => {
    const filed = withFund({ scheduleK3: canada(8000, 800) });
    expect(filed.pending).toEqual([]);
    expect(filed.line("0.header.c_passive_category_income")).toBe(true);
    expect(filed.line("0.line.i_foreign_country_name_col_a")).toBe("Canada");
    expect(filed.line("0.line.1a_gross_income_description")).toBe("Interest");
    expect(filed.line("0.line.1a_gross_foreign_income_col_a")).toBe(8000);
    // 8,000 / 510,000 = 0.0157; 15,750 × 0.0157 = 247; 8,000 − 247 = 7,753.
    expect(filed.line("0.line.3e_gross_income_all_sources_col_a")).toBe(510000);
    expect(filed.line("0.line.3f_divide_3d_by_3e_col_a")).toBe("0.0157");
    expect(filed.line("0.line.3g_multiply_3c_by_3f_col_a")).toBe(247);
    expect(filed.line("0.line.7_net_foreign_source_income")).toBe(7753);
    expect(filed.line("0.line.row_a_date_paid_or_accrued_col_l")).toBe("1099 taxes");
    expect(filed.line("0.line.row_a_usd_withheld_interest_col_s")).toBe(800);
    // 7,753 / 494,250 = 0.0157; 57,231 + 35% × 243,725 = 142,535; × 0.0157 = 2,238.
    expect(filed.line("1.line.18_taxable_income_all_sources")).toBe(494250);
    expect(filed.line("1.line.20_tax_before_credits")).toBe(142535);
    expect(filed.line("1.line.21_maximum_amount_of_credit")).toBe(2238);
    expect(filed.values[CREDIT]).toBe(800);
    // 3.8% × 10,000: no credit against it.
    expect(filed.values["form-8960.0.line.17"]).toBe(380);
  });

  it("line 4a takes a share of the mortgage interest above $5,000 of foreign income, line 4b none", () => {
    const { values, info } = withFund({ scheduleK3: canada(8000, 800) });
    const itemized = {
      ...values,
      "schedule-a.0.line.5e_salt_cap": 10000,
      "schedule-a.0.line.8e_total_mortgage_interest_points": 30000,
    };
    const set = form1116Set(itemized, { ...info, useItemizedDeductions: true }) as Form1116Set;
    // 10,000 × 0.0157 = 157; 30,000 × 0.0157 = 471.
    expect(set.copies[0].partI).toMatchObject([{ line3a: 10000, line3g: 157, line4a: 471 }]);
  });

  it("the schedule's interest expense is all U.S. at $4,000 of foreign income, and shared at $8,000", () => {
    const expense = { interestExpense: 300, totalGrossIncome: 40000 };
    const small = withFund({ scheduleK3: canada(4000, 800, expense) });
    // The fund's 40,000 is 30,000 above its box 5: 4,000 / 540,000 = 0.0074; 15,750 × 0.0074 = 117.
    expect(small.line("0.line.6_total_deductions_and_losses_total")).toBe(117);
    expect(small.line("0.line.4b_other_interest_expense_col_a")).toBeUndefined();
    expect(small.values[CREDIT]).toBe(800);
    // A small limited partner's share follows the fund's gross income: 300 × 8,000 / 40,000 = 60.
    const large = withFund({ scheduleK3: canada(8000, 800, expense) });
    expect(large.line("0.line.4b_other_interest_expense_col_a")).toBe(60);
    // 8,000 / 540,000 = 0.0148; 15,750 × 0.0148 = 233; and the 60.
    expect(large.line("0.line.6_total_deductions_and_losses_total")).toBe(293);
    expect(large.values[CREDIT]).toBe(800);
    // At 10% the owner's assets decide, and no fact holds them.
    const tenth = withFund({ profitPercent: 10, scheduleK3: canada(8000, 800, expense) });
    expect(tenth.gap(CREDIT)).toContain("Amador Fund LP (partnership K-1): the interest expense");
    expect(tenth.values["form-1040.line.11a"]).toBe(510000);
  });

  it("the AMT credit has its own limit: 2,158 of a 2,200 tax", () => {
    const spread = row("amt", "amt.iso_exercise_spread", 400000);
    const facts = fundFacts({ scheduleK3: canada(8000, 2200) });
    const amt = run([...single, ...creditAnswers, ...facts, spread]);
    expect(amt.values[CREDIT]).toBe(2200);
    // AMTI 910,000; exemption 88,100 − 25% × 283,650 = 17,187; 28% × 892,813 − 4,782 = 245,206.
    expect(amt.values["form-6251.0.line.7_tax_on_line_6"]).toBe(245206);
    // No standard deduction for the AMT: 8,000 / 910,000 = 0.0088; × 245,206 = 2,158.
    expect(amt.values["form-6251.0.line.8_amt_foreign_tax_credit"]).toBe(2158);
    // 245,206 − 2,158 − (142,535 − 2,200) = 102,713.
    expect(amt.values["form-6251.0.line.11_amt"]).toBe(102713);
  });
});

/*
 * Two countries, qualified dividends, deductions and business income. AGI
 * 517,000 = 500,000 + 6,000 + 2,000 + 9,000; taxable income 501,250.
 */
const twoCountries: Fund = {
  boxes: [
    { box: "1", amount: 6000 },
    { box: "5", amount: 2000 },
    { box: "6a", amount: 9000 },
    { box: "6b", amount: 5000 },
    { box: "21", amount: 1550 },
  ],
  scheduleK3: {
    foreignIncome: [
      { country: "Japan", ordinaryDividends: 2000, qualifiedDividends: 5000, foreignTax: 1400 },
      { country: "Ireland", interest: 1000, foreignTax: 150 },
    ],
    relatedDeductions: 400,
    totalGrossIncome: 40000,
    otherParts: false,
  },
};

describe("two countries, qualified dividends, deductions, and business income on Schedule E", () => {
  it("figures each column, and the limit is below the taxes", () => {
    const filed = withFund(twoCountries);
    const columns = (name: string) =>
      ["a", "b"].map((letter) => filed.line(`0.line.${name}_col_${letter}`));
    expect(filed.pending).toEqual([]);
    expect(columns("i_foreign_country_name")).toEqual(["Japan", "Ireland"]);
    expect(filed.line("0.line.1a_gross_income_description")).toBe("Dividends, Interest");
    // The qualified dividends are taxed at 15%: 2,000 + 5,000 × 0.4054 = 4,027.
    expect(columns("1a_gross_foreign_income")).toEqual([4027, 1000]);
    // 400 by gross income: 7,000 and 1,000 of 8,000.
    expect(columns("2_expenses_definitely_related")).toEqual([350, 50]);
    expect(columns("3d_gross_foreign_source_income")).toEqual([7000, 1000]);
    // 500,000 of wages and the fund's whole gross income, 40,000: its 6,000 is a net amount.
    expect(columns("3e_gross_income_all_sources")).toEqual([540000, 540000]);
    expect(columns("3f_divide_3d_by_3e")).toEqual(["0.013", "0.0019"]);
    expect(columns("3g_multiply_3c_by_3f")).toEqual([205, 30]);
    expect(columns("6_total_deductions_and_losses")).toEqual([555, 80]);
    expect(filed.line("0.line.7_net_foreign_source_income")).toBe(4392);
    // The Worksheet for Line 18: 501,250 − 5,000 × 0.5946.
    expect(filed.line("1.line.18_taxable_income_all_sources")).toBe(498277);
    // 57,231 + 35% × 245,725 = 143,235, and 15% × 5,000.
    expect(filed.line("1.line.20_tax_before_credits")).toBe(143985);
    // 4,392 / 498,277 = 0.0088; × 143,985 = 1,267, less than the 1,550 of taxes.
    expect(filed.values[CREDIT]).toBe(1267);
  });

  it("a part that is not creditable comes off the countries in proportion, once", () => {
    const answers = [
      ...creditAnswers.slice(1),
      row("foreign", FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable, true),
    ];
    const asked = run([...single, ...answers, ...fundFacts(twoCountries)]);
    expect(asked.pending).toEqual([makeTaxNotCreditableKey(FUND)]);
    // 310 of 1,550 is 20%: 1,400 − 280 and 150 − 30.
    const amount = row("foreign", makeTaxNotCreditableKey(FUND), 310);
    const less = run([...single, ...answers, amount, ...fundFacts(twoCountries)]);
    expect(less.line("0.line.row_a_total_foreign_taxes_col_u")).toBe(1120);
    expect(less.line("0.line.row_b_total_foreign_taxes_col_u")).toBe(120);
    expect(less.values[CREDIT]).toBe(1240);
  });

  it("waits for the total gross income when the schedule was read without it", () => {
    const scheduleK3 = { ...twoCountries.scheduleK3!, totalGrossIncome: undefined };
    const unstated = withFund({ ...twoCountries, scheduleK3 });
    expect(unstated.pending).toEqual([FUND]);
    expect(unstated.values["form-1040.line.11a"]).toBe(517000);
    expect(unstated.values[CREDIT]).toBeUndefined();
    expect(unstated.gap(CREDIT)).toBeUndefined();
  });
});

describe("what the K-1 waits for, and what stops it", () => {
  it("a schedule with nothing for the owner leaves the return complete", () => {
    const boxes = INTEREST_ONLY;
    const none = withFund({ boxes, scheduleK3: { foreignIncome: [], otherParts: false } });
    const unchecked = withFund({ boxes, scheduleK3Attached: false });
    expect(none.pending).toEqual([]);
    expect(none.files("schedule-3")).toBe(false);
    expect(none.values).toEqual(unchecked.values);
    expect(none.values["form-1040.line.11a"]).toBe(510000);
  });

  it("an S corporation's too: the empty schedule also answers Form 7203 line 3i (elaida)", () => {
    const withSchedule = elaidaScenario.facts.map((fact) => {
      const scheduleK3 = { foreignIncome: [], otherParts: false };
      if (!isK1FactKey(fact.key)) return fact;
      return {
        ...fact,
        value: { ...(fact.value as object), scheduleK3Attached: true, scheduleK3 },
      };
    });
    const before = run(elaidaScenario.facts, elaidaScenario.decisions);
    const after = run(withSchedule, elaidaScenario.decisions);
    expect(after.pending).toEqual(before.pending);
    expect(after.values).toEqual(before.values);
  });

  it("an attached schedule nobody has read holds the K-1's income too", () => {
    const unread = withFund({});
    expect(unread.pending).toEqual([FUND]);
    expect(unread.values["form-1040.line.11a"]).toBeUndefined();
  });

  it("a tax with no schedule attached holds only the credit", () => {
    const unrequested = withFund({ scheduleK3Attached: false });
    expect(unrequested.pending).toEqual([FUND]);
    expect(unrequested.values["form-1040.line.11a"]).toBe(510000);
    expect(unrequested.values[CREDIT]).toBeUndefined();
  });

  it("an amount the fact does not hold stops the K-1, and says so", () => {
    const other = withFund({ scheduleK3: canada(8000, 800, { otherParts: true }) });
    for (const line of [LINE_41, CREDIT]) {
      expect(other.gap(line)).toContain("Amador Fund LP (partnership K-1): its Schedule K-3");
    }
  });

  it("the schedule's tax counts when box 21 differs", () => {
    expect(withFund({ scheduleK3: canada(8000, 700) }).values[CREDIT]).toBe(700);
  });

  it("a basis that does not cover the foreign tax is a gap on the credit only", () => {
    // Basis 0 + 10,000 of interest − 10,000 distributed: the 800 carries to 2026.
    const boxes = [...INTEREST_ONLY, { box: "19", code: "A", amount: 10000 }];
    const short = withFund(
      { boxes: [...boxes, { box: "21", amount: 800 }], scheduleK3: canada(8000, 800) },
      { partnershipBasisAtStart: 0 },
    );
    expect(short.gap(CREDIT)).toContain("the basis limit changes the foreign taxes");
    expect(short.values["form-1040.line.11a"]).toBe(510000);
  });
});

describe("on other returns", () => {
  it("a joint return elects up to $600 (tam)", () => {
    const taxed = (foreignTax: number) => {
      const facts = fundFacts({ scheduleK3: canada(8000, foreignTax) });
      return run([...tamScenario.facts, ...creditAnswers, ...facts], tamScenario.decisions);
    };
    const elected = taxed(600);
    expect(elected.files("form-1116")).toBe(false);
    expect(elected.values[CREDIT]).toBe(600);
    // One dollar more files the form; tam's own timber K-1 has no schedule, so line 3e is a gap.
    const filed = taxed(601);
    expect(filed.files("form-1116")).toBe(true);
    expect(filed.gap(CREDIT)).toContain("only the net amount from Two Rivers Timber Fund LP");
  });

  it("California has no such credit: Form 540 is the same with and without the taxes (nisao)", () => {
    const caLines = (scheduleK3: K1ScheduleK3, boxes = INTEREST_ONLY) => {
      const facts = fundFacts({ boxes, scheduleK3 });
      const { values } = run(
        [...nisaoScenario.facts, ...creditAnswers, ...facts],
        nisaoScenario.decisions,
      );
      const california = Object.entries(values).filter(([id]) => id.startsWith("form-540."));
      return { credit: values[CREDIT], california: Object.fromEntries(california) };
    };
    const taxed = caLines(canada(8000, 250), [...INTEREST_ONLY, { box: "21", amount: 250 }]);
    const untaxed = caLines({ foreignIncome: [], otherParts: false });
    expect(taxed.credit).toBe(250);
    expect(taxed.california["form-540.line.64_total_tax"]).toBeGreaterThan(0);
    expect(taxed.california).toEqual(untaxed.california);
  });
});
