/*
 * A trust's last year on Schedule K-1 (Form 1041): the losses it passes on (box
 * 11), the payments (box 13) and the tax-exempt interest (box 14 code A), worked
 * by hand from irs-1041k1-inst-2025::sec::box-11-codes-c-and-d-unused-capital-loss::b01,
 * ::box-13-credits-and-credit-recapture::b01,
 * ::note-form-1041-t-allocation-of-estimated-tax-payments-to::b01 and Schedule
 * K-1 (Form 1041) 2025, page 2.
 */

import { describe, expect, it } from "vitest";
import {
  ESTIMATED_TAX_KEYS,
  FARMER_OR_FISHERMAN_KEYS,
  K1_CATEGORY,
  makeEstimatedTaxPaymentFactKey,
  makeInterestFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeSocialSecurityFactKey,
  NET_INVESTMENT_INCOME_KEYS,
  type K1Box,
} from "../../../../src/facts/index.js";
import { resolve2210FInfo } from "../../../../src/federal/2210-f/resolveInfo.js";
import { columnOfPayment } from "../../../../src/federal/2210/dates.js";
import { estimatedTaxPayments } from "../../../../src/federal/2210/payments.js";
import { resolve2210Info } from "../../../../src/federal/2210/resolveInfo.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";
import { computeCapitalLossCarryoverFrom2024 } from "../../../../src/worksheets/priorYear/capitalLossCarryover.js";
import { TRUST_K1_KEY, trustFact, trustReturn } from "./trustReturn.js";

/* The K-1 of the design (k1.md, K7). */
const LAST_YEAR: K1Box[] = [
  { box: "1", amount: 1000 },
  { box: "4a", amount: 7000 },
  { box: "11", code: "A", amount: 4000 },
  { box: "11", code: "C", amount: 2000 },
  { box: "11", code: "D", amount: 9000 },
  { box: "13", code: "A", amount: 5000 },
  { box: "13", code: "B", amount: 120 },
  { box: "14", code: "A", amount: 700 },
];

const num = (value: unknown) => value as number;

describe("the whole K-1 of a trust's last year, wages of $450,000", () => {
  /* None of box 11 code A is for investment income (Form 8960 line 10). */
  const none = trustFact(
    "investment_income",
    NET_INVESTMENT_INCOME_KEYS.additionalModifications,
    0,
  );
  const { value, gap, pending, result } = trustReturn({ boxes: LAST_YEAR, facts: [none] });

  it("puts the unused capital losses on Schedule D lines 5 and 12", () => {
    // 0 - 2,000; 7,000 - 9,000.
    expect(value("schedule-d.0.line.5_net_short_term_passthrough")).toBe(-2000);
    expect(value("schedule-d.0.line.12_net_long_term_passthrough")).toBe(-2000);
    expect(value("schedule-d.1.line.16_combined_gain_loss")).toBe(-4000);
    // The taxpayer's own carryover lines stay blank.
    expect(value("schedule-d.0.line.6_short_term_loss_carryover")).toBeUndefined();
    expect(value("schedule-d.0.line.14_long_term_loss_carryover")).toBeUndefined();
  });

  it("limits the loss to $3,000: 450,000 + 1,000 - 3,000 - 4,000 is an AGI of 444,000", () => {
    expect(value("schedule-d.1.line.21_allowable_loss")).toBe(3000);
    expect(value("form-1040.line.7a")).toBe(-3000);
    expect(value("schedule-1.1.line.24k")).toBe(4000);
    expect(value("form-1040.line.11a")).toBe(444000);
  });

  it("carries $1,000 of long-term loss to 2026 by the Capital Loss Carryover Worksheet", () => {
    /*
     * Lines 1 to 4: 3,000 of the loss is used. Lines 5 to 8: 2,000 short-term,
     * all used. Lines 9 to 13: 2,000 long-term less the other 1,000 is 1,000.
     */
    const next = computeCapitalLossCarryoverFrom2024(
      { lines: { line15: num(value("form-1040.line.15")) } } as never,
      {
        line7: value("schedule-d.0.line.7_net_short_term_gain_loss"),
        line15: value("schedule-d.0.line.15_net_long_term_gain_loss"),
        line16: value("schedule-d.1.line.16_combined_gain_loss"),
        line21: -num(value("schedule-d.1.line.21_allowable_loss")),
      } as never,
    );
    expect(next).toMatchObject({ shortTerm: 0, longTerm: 1000 });
  });

  it("puts the payments on Form 1040 lines 25c and 26 and the tax-exempt interest on 2a", () => {
    expect(value("form-1040.line.26")).toBe(5000);
    // The W-2 withheld 0.9% of 250,000, or 2,250 (Form 8959 line 24), and the K-1 has 120.
    expect(value("form-8959.0.line.24_total_additional_medicare_tax_withholding")).toBe(2250);
    expect(value("form-1040.line.25c")).toBe(2370);
    expect(value("form-1040.line.2a")).toBe(700);
  });

  it("needs a copy of the K-1 with the return, and nothing else is missing or a gap", () => {
    expect(result.attachments.map((each) => [each.attachmentId, each.about])).toEqual([
      ["1040.schedule-k-1-withholding", "Ash Family Trust"],
    ]);
    expect(pending).toEqual(["attachment.1040.schedule-k-1-withholding.ash"]);
    expect(gap("schedule-e.1.line.41_total_income_or_loss")).toBeUndefined();
  });

  it("does not count the losses as income for the net investment income tax: 1,000 - 3,000 is no tax", () => {
    expect(value("form-8960.0.line.5a")).toBe(-3000);
    expect(value("form-8960.0.line.17")).toBe(0);
  });
});

describe("line 26 and Form 2210", () => {
  const facts = (boxes: K1Box[], extra: ReturnType<typeof trustFact>[] = []) =>
    makeResolverInputs({
      facts: [
        trustFact(K1_CATEGORY, TRUST_K1_KEY, {
          form: "1041",
          entityName: "Ash Family Trust",
          entityEin: "00-0004242",
          boxes,
        }),
        ...extra,
      ],
      decisions: [],
    });
  const own = trustFact("estimated_payments", makeEstimatedTaxPaymentFactKey("q1"), {
    date: "2025-04-15",
    amount: 1500,
  });
  const boxA: K1Box[] = [{ box: "13", code: "A", amount: 5000 }];

  it("counts box 13 code A as a payment of January 15, 2026, in the last column", () => {
    expect(estimatedTaxPayments(facts(boxA, [own])).map((payment) => payment.value)).toEqual([
      { date: "2025-04-15", amount: 1500 },
      { date: "2026-01-15", amount: 5000 },
    ]);
    const waiver = trustFact("estimated_payments", ESTIMATED_TAX_KEYS.waiverRequest, "entire");
    const info = resolve2210Info(facts(boxA, [own, waiver]));
    expect(info.estimatedTaxPaid).toBe(6500);
    const payments = info.form2210?.estimatedPayments ?? [];
    expect(payments.map(({ day, amount }) => [columnOfPayment(day), amount])).toEqual([
      [0, 1500],
      [3, 5000],
    ]);
  });

  it("pays a farmer's estimated tax by the Form 2210-F due date, not late", () => {
    const farmer = [
      trustFact("other", FARMER_OR_FISHERMAN_KEYS.grossIncome2025, {
        totalGrossIncome: 90000,
        farmingOrFishingGrossIncome: 80000,
      }),
      trustFact("estimated_payments", ESTIMATED_TAX_KEYS.waiverRequest, "entire"),
    ];
    const info = resolve2210FInfo(facts(boxA, farmer));
    expect(info.form2210F).toMatchObject({ paymentsByDueDate: 5000, latePayments: [] });
  });

  it("leaves line 26 blank with no payment of either kind", () => {
    expect(resolve2210Info(facts([{ box: "1", amount: 10 }])).estimatedTaxPaid).toBeUndefined();
  });
});

describe("line 25c", () => {
  it("adds box 15 code O of a partnership and box 13 code O of an S corporation, with one copy of each K-1", () => {
    const owner = { owner: "taxpayer", materiallyParticipated: true, allInvestmentAtRisk: true };
    const { value, result } = trustReturn({
      boxes: [{ box: "1", amount: 1000 }],
      wages: 150000,
      facts: [
        trustFact(K1_CATEGORY, makePartnershipK1FactKey("elm"), {
          form: "1065",
          entityName: "Elm Partners",
          entityEin: "00-0004243",
          boxes: [
            { box: "5", amount: 400 },
            { box: "15", code: "O", amount: 96 },
          ],
        }),
        trustFact(K1_CATEGORY, makeK1HoldingFactKey("elm"), {
          ...owner,
          partnershipBasisAtStart: 9000,
        }),
        trustFact(K1_CATEGORY, makeSCorporationK1FactKey("oak"), {
          form: "1120-S",
          entityName: "Oak Inc.",
          entityEin: "00-0004244",
          boxes: [
            { box: "4", amount: 100 },
            { box: "13", code: "O", amount: 24 },
          ],
        }),
        trustFact(K1_CATEGORY, makeK1HoldingFactKey("oak"), {
          ...owner,
          stockBasisAtStart: 9000,
        }),
      ],
    });
    // No Form 8959 withholding under $200,000 of wages: 96 + 24.
    expect(value("form-1040.line.25c")).toBe(120);
    expect(value("form-1040.line.2b")).toBe(1500);
    expect(result.attachments.map((each) => each.key).sort()).toEqual([
      "attachment.1040.schedule-k-1-withholding.elm",
      "attachment.1040.schedule-k-1-withholding.oak",
    ]);
  });

  it("is blank, with no copy to attach, when no K-1 withheld anything", () => {
    const { value, result } = trustReturn({ boxes: [{ box: "1", amount: 1000 }], wages: 90000 });
    expect(value("form-1040.line.25c")).toBeUndefined();
    expect(result.attachments).toEqual([]);
  });
});

describe("tax-exempt interest in the taxable social security worksheet", () => {
  const benefits = trustFact("retirement", makeSocialSecurityFactKey("ssa"), {
    payerName: "Social Security Administration",
    box3: 20000,
    box5: 20000,
  });

  it("counts box 14 code A: 6,850 of 20,000 is taxable, not 4,000", () => {
    /*
     * With $30,000 of wages: 10,000 + 30,000 + 5,000 = 45,000. Over 32,000 by
     * 13,000; over 12,000 more by 1,000. Half of 12,000 is 6,000, 85% of 1,000 is 850.
     */
    const withInterest = trustReturn({
      boxes: [{ box: "14", code: "A", amount: 5000 }],
      wages: 30000,
      facts: [benefits],
    });
    expect(withInterest.value("form-1040.line.2a")).toBe(5000);
    expect(withInterest.value("form-1040.line.6b")).toBe(6850);
    // Without it: 40,000 is over 32,000 by 8,000, and half is 4,000.
    const without = trustReturn({ boxes: [], wages: 30000, facts: [benefits] });
    expect(without.value("form-1040.line.6b")).toBe(4000);
  });
});

describe("the two rate worksheets take the long-term carryover (box 11 code D)", () => {
  it("28% rate gain: 6,000 of collectibles less 2,500 is 3,500 on line 18", () => {
    const { value } = trustReturn({
      boxes: [
        { box: "4a", amount: 20000 },
        { box: "4b", amount: 6000 },
        { box: "11", code: "D", amount: 2500 },
      ],
      decisions: { "decisions.scope.must_file_schedule_d": true },
    });
    expect(value("schedule-d.0.line.12_net_long_term_passthrough")).toBe(17500);
    expect(value("schedule-d.1.line.18_rate_gain_worksheet_amount")).toBe(3500);
  });

  it("unrecaptured section 1250 gain: 8,000 less 2,500 is 5,500 on line 19", () => {
    const { value } = trustReturn({
      boxes: [
        { box: "4a", amount: 20000 },
        { box: "4c", amount: 8000 },
        { box: "11", code: "D", amount: 2500 },
      ],
    });
    expect(value("schedule-d.1.line.19_unrecaptured_sec1250_gain")).toBe(5500);
  });

  it("follows example 2 of the regulation on the short-term loss", () => {
    /*
     * cfr-26-2025::sec::s1.642(h)-1::c-ex2: gains of 4,000 short-term and 6,000
     * long-term, half of the trust's carryovers of 20,000 and 12,000. The
     * short-term loss of 6,000 is left: 1,000 was deducted in 1966, 3,000 is now.
     */
    const { value } = trustReturn({
      boxes: [
        { box: "3", amount: 4000 },
        { box: "4a", amount: 6000 },
        { box: "11", code: "C", amount: 10000 },
        { box: "11", code: "D", amount: 6000 },
      ],
    });
    expect(value("schedule-d.0.line.5_net_short_term_passthrough")).toBe(-6000);
    expect(value("schedule-d.0.line.12_net_long_term_passthrough")).toBe(0);
    expect(value("schedule-d.1.line.21_allowable_loss")).toBe(3000);
  });

  it("the short-term carryover alone goes on line 5 and files Schedule D", () => {
    const { value, files } = trustReturn({ boxes: [{ box: "11", code: "C", amount: 1200.4 }] });
    expect(files("schedule-d")).toBe(true);
    expect(value("schedule-d.0.line.5_net_short_term_passthrough")).toBe(-1200);
    expect(value("form-1040.line.7a")).toBe(-1200);
  });

  it("reads a carryover printed with a minus as the same loss", () => {
    const { value } = trustReturn({ boxes: [{ box: "11", code: "D", amount: -900 }] });
    expect(value("schedule-d.0.line.12_net_long_term_passthrough")).toBe(-900);
  });
});

describe("the trust's own deductions and the passive and at-risk limits", () => {
  it("stops none of them: no Form 6198 or 8582, and no gap", () => {
    const { value, gap, files } = trustReturn({
      boxes: [
        { box: "10", amount: 600 },
        { box: "11", code: "A", amount: 4000 },
        { box: "11", code: "D", amount: 500 },
      ],
      facts: [
        trustFact("investment_income", makeInterestFactKey("bank"), {
          payerName: "Bank",
          box1: 100,
        }),
      ],
    });
    expect(gap("schedule-e.1.line.41_total_income_or_loss")).toBeUndefined();
    expect(files("form-6198")).toBe(false);
    expect(files("form-8582")).toBe(false);
    expect(value("form-1040.line.11a")).toBe(450000 + 100 - 500 - 4000);
  });
});

describe("a K-1's boxes that other lines read", () => {
  it("box 14 code F, gross farm income, goes on Schedule E line 42 and stops nothing", () => {
    // 450,000 + 6,000: box 6 has the income already.
    const run = trustReturn({
      boxes: [
        { box: "6", amount: 6000 },
        { box: "14", code: "F", amount: 21000 },
      ],
    });
    expect(run.value("schedule-e.1.line.42_farming_fishing_reconciliation")).toBe(21000);
    expect(run.value("form-1040.line.11a")).toBe(456000);
  });

  it("a loss in box 4a is a gap that says where a trust's loss belongs", () => {
    const run = trustReturn({
      boxes: [
        { box: "1", amount: 200 },
        { box: "4a", amount: -5000 },
      ],
    });
    expect(run.gap("schedule-d.0.line.12_net_long_term_passthrough")).toMatch(
      /box 11 codes C and D/,
    );
    expect(run.value("form-1040.line.7a")).toBeUndefined();
    expect(run.value("form-1040.line.11a")).toBeUndefined();
    expect(run.value("form-1040.line.2b")).toBe(200);
  });
});
