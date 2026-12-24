/*
 * A K-1's section 1231 gain or loss: Form 1065 box 10 and Form 1120-S box 9 on
 * Form 4797 line 2, column (g)
 * (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01,
 * irs-1120sk1-inst-2025::sec::box-9-net-section-1231-gain-loss::b02). Single, Florida,
 * wages of 400,000; made-up entities. Every amount is worked by hand in the
 * comment next to it.
 */

import { describe, expect, it } from "vitest";
import { SECTION_1231_KEYS, type K1Box, type K1FactValue } from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { line6Gap, MAGI_WITH_FORM_4797_GAP } from "../../../../src/federal/8582/magiGap.js";
import { itemsOf } from "../../../../src/federal/passThrough/items.js";
import {
  evaluateK1s,
  limitedPartner,
  LP_KEY,
  LP_NAME,
  row,
  S_HOLDING_KEY,
  S_KEY,
  shareholder,
} from "./k1Return.js";

/* Line 8: the section 1231 losses of the five earlier years that no gain has recaptured. */
const earlierLosses = (amount: number): TaxFactRow =>
  row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, amount);

const LINE_7 = "0.line.7_net_section_1231_gain_loss";
const LINE_18B = "0.line.18b_redetermined_ordinary_gain_loss";
const agi = (run: ReturnType<typeof evaluateK1s>) => run.value("form-1040", "line.11a");
const form4797 = (run: ReturnType<typeof evaluateK1s>, line: string) =>
  run.value("form-4797", line);

const business: K1Box = { box: "1", amount: 10000 };
const gain: K1Box = { box: "9", amount: 12000 };

describe("a shareholder who works in the business", () => {
  it("a gain of 12,000 is long-term gain, and out of net investment income", () => {
    const run = evaluateK1s([
      ...shareholder([business, { box: "4", amount: 1000 }, gain]),
      earlierLosses(0),
    ]);
    expect(form4797(run, "0.line.2_row1_col_a")).toBe(
      "From Schedule K-1 (Form 1120-S), Dockside Press, Inc.",
    );
    for (const column of ["b", "c", "d", "e", "f"]) {
      expect(form4797(run, `0.line.2_row1_col_${column}`)).toBeUndefined();
    }
    expect(form4797(run, "0.line.2_row1_col_g")).toBe(12000);
    expect(form4797(run, LINE_7)).toBe(12000);
    expect(form4797(run, LINE_18B)).toBeUndefined();
    expect(run.value("schedule-d", "0.line.11_long_term_gain_other_forms")).toBe(12000);
    // 400,000 + 10,000 + 1,000 + 12,000.
    expect(agi(run)).toBe(423000);
    expect(run.value("form-8960", "0.line.5a")).toBe(12000);
    expect(run.value("form-8960", "0.line.5b")).toBe(-12000);
    // The interest alone: 3.8% of 1,000.
    expect(run.value("form-8960", "0.line.8")).toBe(1000);
    expect(run.value("form-8960", "0.line.17")).toBe(38);
  });

  it("with 5,000 of earlier section 1231 losses, 7,000 is long term and 5,000 ordinary", () => {
    const run = evaluateK1s([...shareholder([business, gain]), earlierLosses(5000)]);
    expect(run.value("schedule-d", "0.line.11_long_term_gain_other_forms")).toBe(7000);
    expect(form4797(run, "0.line.12_gain_from_line_7_or_8")).toBe(5000);
    expect(run.value("schedule-1", "0.line.4")).toBe(5000);
    expect(agi(run)).toBe(422000);
  });

  it("a loss of 8,000 is an ordinary loss", () => {
    const run = evaluateK1s(shareholder([business, { box: "9", amount: -8000 }]));
    expect(form4797(run, LINE_7)).toBe(-8000);
    expect(form4797(run, "0.line.11_loss_from_line_7")).toBe(8000);
    expect(run.value("schedule-1", "0.line.4")).toBe(-8000);
    expect(agi(run)).toBe(402000);
  });

  it("the basis limit comes first", () => {
    // Basis 2,000 + 1,000 of box 1 = 3,000 for a loss of 8,000.
    const run = evaluateK1s(
      shareholder(
        [
          { box: "1", amount: 1000 },
          { box: "9", amount: -8000 },
        ],
        { stockBasisAtStart: 2000 },
      ),
    );
    expect(form4797(run, LINE_7)).toBe(-3000);
    expect(run.value("form-7203", "1.line.39_net_section_1231_loss_col_e")).toBe(5000);
    expect(agi(run)).toBe(398000);
  });

  it("a loss carried from last year's basis limit is a row of its own", () => {
    const run = evaluateK1s([
      ...shareholder([business, gain], {
        carriedLosses: { basis: { netSection1231Loss: 5000 } },
      }),
      earlierLosses(0),
    ]);
    expect(form4797(run, "0.line.2_row2_col_a")).toMatch(/, loss carried from an earlier year$/);
    expect(form4797(run, "0.line.2_row2_col_g")).toBe(-5000);
    expect(form4797(run, LINE_7)).toBe(7000);
  });

  it("asks for the earlier losses of a gain, and income waits", () => {
    const run = evaluateK1s(shareholder([business, gain]));
    expect(run.missingOf("form-4797")).toEqual([SECTION_1231_KEYS.nonrecapturedLosses]);
    expect(form4797(run, LINE_7)).toBe(12000);
    expect(agi(run)).toBeUndefined();
  });

  it("box 8c limits line 19 to the gain", () => {
    const run = evaluateK1s([
      ...shareholder([business, gain, { box: "8c", amount: 3000 }]),
      earlierLosses(0),
    ]);
    expect(run.value("schedule-d", "1.line.19_unrecaptured_sec1250_gain")).toBe(3000);
  });
});

describe("a limited partner's rental", () => {
  const REALTY = { realEstateProfessional: false };
  const rental = (box2: number, box10: number) =>
    evaluateK1s([
      ...limitedPartner(
        [
          { box: "2", amount: box2 },
          { box: "10", amount: box10 },
        ],
        REALTY,
      ),
      earlierLosses(0),
    ]);

  it("a gain of 9,000 frees a rental loss of 9,000", () => {
    const run = rental(-9000, 9000);
    expect(form4797(run, LINE_7)).toBe(9000);
    expect(run.value("form-8582", "0.line.2a_other_net_income")).toBe(9000);
    // The form prints the loss in parentheses.
    expect(run.value("form-8582", "0.line.2b_other_net_loss")).toBe(9000);
    expect(run.value("schedule-e", "1.line.28_row_a_col_g_passive_loss_allowed")).toBe(9000);
    // 400,000 − 9,000 + 9,000.
    expect(agi(run)).toBe(400000);
    // Both stay in net investment income.
    expect(run.value("form-8960", "0.line.4a")).toBe(-9000);
    expect(run.value("form-8960", "0.line.5a")).toBe(9000);
    expect(run.value("form-8960", "0.line.5b")).toBeUndefined();
    expect(run.value("form-8960", "0.line.8")).toBe(0);
  });

  it("a gain of 4,000 frees 4,000 of a rental loss of 10,000", () => {
    const run = rental(-10000, 4000);
    expect(run.value("schedule-e", "1.line.28_row_a_col_g_passive_loss_allowed")).toBe(4000);
    expect(form4797(run, LINE_7)).toBe(4000);
    expect(agi(run)).toBe(400000);
  });

  it("is the rental's even when the partner works in the business", () => {
    const run = evaluateK1s([
      ...limitedPartner(
        [
          { box: "2", amount: 5000 },
          { box: "10", amount: 3000 },
        ],
        { ...REALTY, materiallyParticipated: true },
      ),
      earlierLosses(0),
    ]);
    // 5,000 + 3,000, and none comes out.
    expect(run.value("form-8960", "0.line.5b")).toBeUndefined();
    expect(run.value("form-8960", "0.line.8")).toBe(8000);
  });

  it("a passive loss is a gap that names Form 8582", () => {
    const run = rental(5000, -2000);
    expect(run.gapOf("form-4797", LINE_7)).toMatch(
      /passive section 1231 loss goes through Form 8582/,
    );
    expect(agi(run)).toBeUndefined();
  });
});

describe("which activity the amount is from", () => {
  const working = { materiallyParticipated: true };
  const kindsOf = (boxes: K1Box[]) =>
    itemsOf(LP_KEY, {
      form: "1065",
      entityName: LP_NAME,
      entityEin: "00-0008201",
      boxes,
    } satisfies K1FactValue).map((item) => item.kind);

  it("is the K-1's only one of boxes 1, 2 and 3, or the one its statement names", () => {
    const box10: K1Box = { box: "10", amount: 100 };
    expect(kindsOf([{ box: "1", amount: 5 }, box10])).toEqual([undefined, "business"]);
    expect(kindsOf([{ box: "2" }, box10])).toEqual([undefined, "rental_real_estate"]);
    expect(kindsOf([{ box: "3", amount: 5 }, box10])).toEqual([undefined, "other_rental"]);
    expect(kindsOf([{ box: "1", amount: 5 }, { box: "2", amount: 5 }, box10])[2]).toBeUndefined();
    expect(
      kindsOf([
        { box: "1", amount: 5 },
        { ...box10, kind: "other_rental" },
      ])[1],
    ).toBe("other_rental");
  });

  it("is asked with no such box and a partner who works in the business", () => {
    const boxes: K1Box[] = [{ box: "10", amount: 3000 }];
    const asked = evaluateK1s([...limitedPartner(boxes, working), earlierLosses(0)]);
    expect(asked.missingOf("form-4797")).toContain(LP_KEY);
    expect(form4797(asked, LINE_7)).toBeUndefined();
    expect(agi(asked)).toBeUndefined();
    const answered = evaluateK1s([
      ...limitedPartner([{ ...boxes[0], kind: "business" }], working),
      earlierLosses(0),
    ]);
    expect(agi(answered)).toBe(403000);
  });

  it("is not asked of a partner who works in neither: both are passive", () => {
    const run = evaluateK1s([...limitedPartner([{ box: "10", amount: 3000 }]), earlierLosses(0)]);
    expect(run.pending.pendingFacts).toEqual([]);
    expect(agi(run)).toBe(403000);
    expect(run.value("form-8960", "0.line.5a")).toBe(3000);
    expect(run.value("form-8960", "0.line.5b")).toBeUndefined();
  });

  it("is a gap when the statement names none of them", () => {
    const run = evaluateK1s([
      ...limitedPartner([{ box: "10", amount: 3000, kind: "other" }]),
      earlierLosses(0),
    ]);
    expect(run.gapOf("schedule-e", "1.line.41_total_income_or_loss")).toMatch(
      /net section 1231 gain \(loss\) \(box 10\): whether it is from/,
    );
    expect(agi(run)).toBeUndefined();
  });
});

describe("the qualified business income deduction", () => {
  /* The statement of one trade: its QBI of 10,000 and W-2 wages, and its section 1231 line. */
  const withStatement = (section1231: K1Box, losses: number, section1231Income?: number) =>
    evaluateK1s([
      ...shareholder(
        [business, section1231, { box: "17", code: "V" }],
        {},
        {
          section199A: {
            qualifiedBusinessIncome: 10000,
            section1231Income,
            specifiedService: false,
            w2Wages: 200000,
            qualifiedPropertyUbia: 0,
          },
        },
      ),
      earlierLosses(losses),
    ]);
  type Run = ReturnType<typeof evaluateK1s>;
  const statementQbi = (run: Run) => run.result.filingInfo.qbiBusinesses?.[0].statementQbi;
  const deduction = (run: Run) => run.value("form-1040", "line.13a");

  it("a gain that stays capital leaves the statement's QBI, with its line or without", () => {
    // 20% of 10,000.
    expect(deduction(withStatement(gain, 0, 12000))).toBe(2000);
    expect(deduction(withStatement(gain, 0))).toBe(2000);
  });

  it("adds the part of the statement's line that ends ordinary", () => {
    // Line 12: 5,000 of the 12,000 is ordinary. All of it is the trade's, then a third.
    expect(deduction(withStatement(gain, 5000, 12000))).toBe(3000);
    expect(statementQbi(withStatement(gain, 5000, 4000))).toBeCloseTo(10000 + 5000 / 3);
    // Line 11: the whole loss, 10,000 - 6,000.
    expect(deduction(withStatement({ box: "9", amount: -6000 }, 0, -6000))).toBe(800);
  });

  it("asks for the line when it matters and is not on file", () => {
    const run = withStatement({ box: "9", amount: -6000 }, 0);
    expect(run.missingOf("form-8995-a")).toContain(S_KEY);
    expect(deduction(run)).toBeUndefined();
    // 0: the statement has no such line.
    expect(deduction(withStatement({ box: "9", amount: -6000 }, 0, 0))).toBe(2000);
  });
});

describe("Form 8582 line 6 (modified AGI)", () => {
  const lines: Record<string, number> = {
    "form-8582.0.line.3_combined": -5000,
    "form-8582.0.line.1d_rental_combined": -5000,
  };
  const gapWith = (rowKey: string) =>
    line6Gap((id) => lines[id], {
      passiveK1Activities: {
        settled: true,
        rows: [
          {
            factKey: rowKey,
            part: "part4",
            name: "Teal",
            netIncome: 9000,
            netLoss: 0,
            priorUnallowedLoss: 14000,
          },
        ],
      },
      form4797Activities: {
        amounts: [{ key: `${LP_KEY}:net_rental_real_estate_income`, ordinary: 9000, total: 9000 }],
        waiting: false,
      },
    });

  it("is a gap with a passive K-1's section 1231 gain that Form 4797 cannot give apart", () => {
    expect(gapWith(`${LP_KEY}:net_rental_real_estate_income`)?.reason).toBe(
      MAGI_WITH_FORM_4797_GAP,
    );
    expect(gapWith(`${LP_KEY}:ordinary_business_income`)).toBeUndefined();
  });
});

describe("what a K-1 that stops does to Form 4797", () => {
  it("a missing answer holds lines 7 and on, and is asked there", () => {
    const run = evaluateK1s([
      ...shareholder([business, gain], { materiallyParticipated: undefined }),
      earlierLosses(0),
    ]);
    expect(form4797(run, LINE_7)).toBeUndefined();
    expect(run.missingOf("form-4797")).toEqual([S_HOLDING_KEY]);
  });
});

/*
 * A publicly traded partnership is a pool of its own, off Form 8582
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10 to ::b13).
 */
describe("a publicly traded partnership's section 1231 gain", () => {
  const units = (boxes: K1Box[], holding = {}) =>
    evaluateK1s([
      ...limitedPartner(
        boxes,
        { netIncomeSource: undefined, ...holding },
        { publiclyTraded: true },
      ),
      earlierLosses(0),
    ]);

  it("goes on Form 4797 line 2 in one row", () => {
    const run = units([{ box: "10", amount: 3000 }]);
    expect(form4797(run, "0.line.2_row1_col_g")).toBe(3000);
    expect(form4797(run, "0.line.2_row2_col_g")).toBeUndefined();
    expect(agi(run)).toBe(403000);
    expect(run.files("form-8582")).toBe(false);
    expect(run.value("form-8960", "0.line.5b")).toBeUndefined();
  });

  it("frees the partnership's own loss, up to the gain", () => {
    const run = units([
      { box: "1", amount: -12000 },
      { box: "10", amount: 7200 },
    ]);
    // The IRS example (irs-8582-inst-2025::sec::special-instructions-for-ptps::b04): 7,200 allowed, 4,800 carried.
    expect(run.value("schedule-e", "1.line.28_row_a_col_g_passive_loss_allowed")).toBe(7200);
    expect(form4797(run, LINE_7)).toBe(7200);
    expect(agi(run)).toBe(400000);
  });

  it("with Schedule E income, the net gain portion is Schedule E's", () => {
    // 5,000 + 4,000 − 2,000 carried = 7,000 of net gain; column (k) has no more than box 1's 5,000.
    const run = units(
      [
        { box: "1", amount: 5000 },
        { box: "10", amount: 4000 },
      ],
      { carriedLosses: { passive: 2000 } },
    );
    expect(run.value("schedule-e", "1.line.28_row_a_col_k_nonpassive_income")).toBe(5000);
    expect(run.value("schedule-e", "1.line.29b_totals_col_g")).toBe(2000);
    // 400,000 + 5,000 + 4,000 − 2,000.
    expect(agi(run)).toBe(407000);
  });

  it("a loss is allowed as far as the partnership's own income goes", () => {
    // 900 - 3: all of it. 400,000 + 900 - 3.
    const small = units([
      { box: "1", amount: 900 },
      { box: "10", amount: -3 },
    ]);
    expect(form4797(small, "0.line.2_row1_col_g")).toBe(-3);
    expect(agi(small)).toBe(400897);
    // 100 - 300: 100 of it.
    const large = units([
      { box: "1", amount: 100 },
      { box: "10", amount: -300 },
    ]);
    expect(form4797(large, "0.line.2_row1_col_g")).toBe(-100);
    expect(agi(large)).toBe(400000);
  });
});
