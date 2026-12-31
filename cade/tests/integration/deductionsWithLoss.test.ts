import { evaluateScenario, type EvaluatedScenario } from "@openreturn/engine";
import {
  makeRemicResidualInterestFactKey,
  makeW2FactKey,
  MORTGAGE_KEYS,
  NOL_KEYS,
} from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import { ITEMIZE_KEY, planClosing } from "../../src/deductions/closing";
import { deductionsFlow } from "../../src/deductions/flow";
import { decision, fact, RENTER, type FactRow } from "./deductionsFixtures";

const recipient = "charitable.all_to_fifty_percent_organizations";
const cash = (amount: number) => fact("charitable.cash", amount, "charitable");
const mortgage = [
  fact(MORTGAGE_KEYS.interestForm1098, 40_000, "mortgage"),
  fact(MORTGAGE_KEYS.outstandingPrincipalForm1098, 1_000_000, "mortgage"),
  fact(MORTGAGE_KEYS.originationDateForm1098, "01/01/2022", "mortgage"),
];

interface Example {
  wages?: number;
  year?: number;
  extra: FactRow[];
  noStatus?: boolean;
  itemize?: boolean;
}

/* The life questions are settled, with zero other deductions. No itemizing decision yet. */
function example({ wages, year, extra, noStatus, itemize }: Example) {
  const facts = [
    ...extra,
    ...RENTER,
    fact("identity.dob", "02/02/1985", "identity"),
    fact("state_local_tax.estimated_payments", 0, "state_local_tax"),
    fact("state_local_tax.prior_year_balance_paid", 0, "state_local_tax"),
  ];
  if (wages !== undefined) {
    facts.push(fact(makeW2FactKey("example"), { box1: wages, box2: 0 }, "wages"));
  }
  if (year) {
    facts.push(fact(NOL_KEYS.carryovers, [{ yearOfLoss: year, carryoverTo2025: 20_000 }]));
  }
  return evaluateScenario({
    filing: { id: "example", taxYear: 2025 },
    facts,
    decisions: [
      ...(noStatus ? [] : [decision("decisions.scope.filing_status", "single")]),
      ...(itemize ? [decision(ITEMIZE_KEY, "itemized")] : []),
    ],
  });
}

function expectItemize(scenario: EvaluatedScenario, amount: number) {
  expect(deductionsFlow(scenario).next.step).toBe("close");
  expect(scenario.deductions.comparison?.federal).toMatchObject({
    standard: 15_750,
    itemized: amount,
    recommendation: "itemize",
  });
}

// Each answer reruns the whole return and the comparison, with and without the loss.
const flowTimeout = { timeout: 30_000 };

describe.each([undefined, 2016, 2022])("deductions with loss year %s", flowTimeout, (year) => {
  it.each([
    [100_000, 25_000],
    [500_000, 110_000],
  ])("asks who received the gifts on wages of %i and closes after the answer", (wages, gift) => {
    const extra = [cash(gift)];
    const open = example({ wages, year, extra });
    expect(deductionsFlow(open).next).toMatchObject({
      step: "ask_amounts",
      items: [{ item: "gifts_cash", keys: [{ key: recipient }] }],
    });
    expect(open.deductions.comparison).toBeUndefined();
    extra.push(fact(recipient, true, "charitable"));
    expectItemize(example({ wages, year, extra }), gift);
  });

  it.each([100_000, 500_000])("compares the mortgage upper bound at %i of wages", (wages) => {
    const result = example({ wages, year, extra: mortgage });
    expectItemize(result, 40_000);
    expect(planClosing(result)?.summary).toContain("$40,000, the most it can be");
    expect(result.filingInfo.mortgageInterestWaits).toBe(true);
  });
});

describe("an open 80% loss limit", flowTimeout, () => {
  it("carries the answer through the itemized return without changing the standard draft", () => {
    const input = {
      wages: 100_000,
      year: 2022,
      extra: [cash(25_000), fact(recipient, true, "charitable")],
    };
    const standard = example(input);
    expectItemize(standard, 25_000);
    const itemized = example({ ...input, itemize: true });
    expect(deductionsFlow(itemized).next.step).toBe("closed");
    // The full loss fits both ways. 2025 single tax table at $64,250 and $55,000.
    for (const [result, income, tax] of [
      [standard, 64_250, 9_055],
      [itemized, 55_000, 7_020],
    ] as const) {
      const fields = result.forms.get("form-1040")!.fields;
      const line = (id: string) =>
        fields.find((field) => field.fieldId === `form-1040.line.${id}`)?.result;
      expect(line("15")).toMatchObject({ ok: true, value: income });
      expect(line("24")).toMatchObject({ ok: true, value: tax });
    }
  });

  it("asks when the gift exceeds 20% only after the loss, even with an open mortgage", () => {
    // $18,000 is below 20% of $100,000 but above 20% of $80,000.
    const input = { wages: 100_000, year: 2022, extra: [cash(18_000), ...mortgage] };
    expect(deductionsFlow(example(input)).next).toMatchObject({
      step: "ask_amounts",
      items: [{ item: "gifts_cash", keys: [{ key: recipient }] }],
    });
    expectItemize(
      example({ ...input, extra: [fact(recipient, true, "charitable"), ...input.extra] }),
      58_000,
    );
  });

  it("asks for the cash to other organizations after no, then uses 30% of the reduced AGI", () => {
    const extra = [cash(25_000), fact(recipient, false, "charitable")];
    const input = { wages: 100_000, year: 2022, extra };
    const key = "charitable.cash_to_other_organizations";
    expect(deductionsFlow(example(input)).next).toMatchObject({
      step: "ask_amounts",
      items: [{ item: "gifts_cash", keys: [{ key }] }],
    });
    extra.push(fact(key, 25_000, "charitable"));
    // The full $20,000 loss fits. 30% of $80,000 allows $24,000.
    expectItemize(example(input), 24_000);
  });

  it("keeps the loan limit once the average balances are known", () => {
    const extra = [
      ...mortgage,
      fact(MORTGAGE_KEYS.averageBalanceGrandfathered, 0),
      fact(MORTGAGE_KEYS.averageBalanceAcquisitionBefore2018, 0),
      fact(MORTGAGE_KEYS.averageBalanceAcquisitionAfter2017, 1_000_000),
      fact(MORTGAGE_KEYS.averageBalanceAllMortgages, 1_000_000),
    ];
    // Pub. 936 Table 1: $750,000 / $1,000,000 × $40,000.
    expectItemize(example({ wages: 100_000, year: 2022, extra }), 30_000);
  });

  it("still needs income and filing status for the comparison", () => {
    for (const extra of [[cash(25_000)], mortgage]) {
      const input = { year: 2022, extra };
      const noIncome = example(input);
      const noStatus = example({ ...input, wages: 100_000, noStatus: true });
      for (const result of [noIncome, noStatus]) {
        expect(deductionsFlow(result).next.step).toBe("wait_for_return");
        expect(result.deductions.comparison).toBeUndefined();
      }
    }
  });

  it("preserves the stop on Schedule 1 line 8a for a REMIC excess inclusion", () => {
    const remic = fact(
      makeRemicResidualInterestFactKey("example"),
      {
        remicName: "Example REMIC",
        remicEin: "00-0000001",
        taxableIncomeOrNetLoss: 10_000,
        line3bIncome: 0,
        excessInclusion: 10_000,
      },
      "investment_income",
    );
    const result = example({ wages: 100_000, year: 2022, extra: [cash(25_000), remic] });
    const line = result.forms
      .get("schedule-1")
      ?.fields.find((field) => field.fieldId === "schedule-1.0.line.8a");
    expect(line?.result).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("860E(a)(3)"),
    });
    expect(deductionsFlow(result).next.step).toBe("wait_for_return");
  });
});
