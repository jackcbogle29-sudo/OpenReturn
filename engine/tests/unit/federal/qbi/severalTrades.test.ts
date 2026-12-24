/*
 * One K-1 whose section 199A statement has several trades or businesses: the
 * W-2 wages and UBIA are "of each qualified trade, business, or aggregation"
 * (irs-1065k1-inst-2025::sec::box-20-other-information::b18), and "each trade or
 * business is a separate trade or business for purposes of applying the W-2
 * wage limitation" (irs-8995a-inst-2025::sec::determining-your-qbi-deduction::b13),
 * so each one is its own row. The base is the synthetic mat couple with an S
 * corporation's K-1 in place of the trust's; joint threshold $394,600, range
 * to $494,600.
 */

import { describe, expect, it } from "vitest";
import {
  K1_CATEGORY,
  makeK1HoldingFactKey,
  makeQbiAggregationFactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1Box,
  type K1HoldingFactValue,
  type Section199AStatement,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { excessBusinessLossHold } from "../../../../src/federal/qbi/excessBusinessLoss.js";
import type { QbiBusiness, QbiFilingInfo } from "../../../../src/federal/qbi/filingInfo.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { matScenario as base } from "../../../scenarios/synthetic/mat/index.js";

const K1 = makeSCorporationK1FactKey("two-rivers");
const MAT_W2 = makeW2FactKey("ebou-dar-logistics");
// Leilwin's wages and the bank interest of the base, less the $31,500 standard deduction.
const OTHER_TAXABLE = 92000 + 420 - 31500;

const fact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});

const trade = (
  businessName: string,
  qualifiedBusinessIncome: number,
  w2Wages: number,
  more: Partial<Section199AStatement> = {},
): Section199AStatement => ({
  businessName,
  qualifiedBusinessIncome,
  w2Wages,
  qualifiedPropertyUbia: 0,
  specifiedService: false,
  ...more,
});

interface Case {
  /* Mat's wages; the default puts taxable income far above the range. */
  wages?: number;
  boxes?: K1Box[];
  holding?: K1HoldingFactValue;
  extra?: TaxFactRow[];
}

function evaluate(statements: Section199AStatement[], options: Case = {}) {
  const [section199A, ...moreSection199A] = statements;
  const income = statements.reduce((total, one) => total + (one.qualifiedBusinessIncome ?? 0), 0);
  const w2 = base.facts.find((row) => row.key === MAT_W2)!;
  const result = evaluateScenario({
    filing: { id: "several-trades-test", taxYear: base.taxYear },
    facts: [
      ...base.facts.filter((row) => row.category !== K1_CATEGORY && row.key !== MAT_W2),
      { ...w2, value: { ...(w2.value as W2FactValue), box1: options.wages ?? 600000 } },
      fact(K1_CATEGORY, K1, {
        form: "1120-S",
        entityName: "Two Rivers Holdings Inc.",
        entityEin: "00-0004343",
        boxes: options.boxes ?? [
          { box: "1", amount: income },
          { box: "17", code: "V" },
        ],
        section199A,
        moreSection199A,
      }),
      fact(K1_CATEGORY, makeK1HoldingFactKey("two-rivers"), {
        owner: "taxpayer",
        materiallyParticipated: true,
        allInvestmentAtRisk: true,
        stockBasisAtStart: 900000,
        ...options.holding,
      }),
      ...(options.extra ?? []),
    ],
    decisions: base.decisions,
  });
  const field = (fieldId: string) =>
    result.forms.get(fieldId.split(".")[0]!)?.fields.find((entry) => entry.fieldId === fieldId)
      ?.result;
  const value = (fieldId: string) => {
    const found = field(fieldId);
    return found?.ok ? found.value : undefined;
  };
  const rows = (result.filingInfo as { qbiBusinesses?: Array<Record<string, unknown>> })
    .qbiBusinesses;
  return { field, value, rows, pending: pendingInputs(result).pendingFacts };
}

const FERRY = trade("Ferry", 100000, 10000);
const MILL = trade("Mill", 100000, 90000);

describe("a section 199A statement with two trades", () => {
  it("limits each trade by its own wages: 5,000 + 20,000, not 40,000", () => {
    const { value, pending } = evaluate([FERRY, MILL]);
    expect(value("form-8995-a.0.part1.business_a_name")).toBe("Ferry");
    expect(value("form-8995-a.0.part1.business_b_name")).toBe("Mill");
    // 20% of 100,000 is 20,000; half the wages is 5,000 and 45,000.
    expect(value("form-8995-a.0.line.13_a")).toBe(5000);
    expect(value("form-8995-a.0.line.13_b")).toBe(20000);
    expect(value("form-8995-a.0.line.16")).toBe(25000);
    expect(value("form-1040.line.13a")).toBe(25000);
    expect(pending).toEqual([]);
  });

  it("is two rows on Form 8995 below the threshold: 20% of 60,000", () => {
    const { value } = evaluate([trade("Ferry", 20000, 0), trade("Mill", 40000, 0)], {
      wages: 100000,
    });
    expect(value("form-8995.0.line.1i_a")).toBe("Ferry");
    expect(value("form-8995.0.line.1ii_c")).toBe(40000);
    expect(value("form-8995.0.line.2")).toBe(60000);
    expect(value("form-1040.line.13a")).toBe(12000);
  });

  it("gives each specified service trade its own Schedule A column in the phase-in range", () => {
    const sstb = { specifiedService: true };
    // Taxable income before the deduction 444,600: half of the range, so 50% of each amount.
    const { value } = evaluate(
      [trade("Counsel", 100000, 10000, sstb), trade("Ledger", 60000, 90000, sstb)],
      { wages: 444600 - 160000 - OTHER_TAXABLE },
    );
    const scheduleA = (line: string) => value(`form-8995-a-schedule-a.0.line.${line}`);
    expect(scheduleA("5_taxable_income_before_qbid")).toBe(444600);
    expect(scheduleA("11_applicable_pct_qbi_col_a")).toBe(50000);
    expect(scheduleA("11_applicable_pct_qbi_col_b")).toBe(30000);
    expect(value("form-8995-a.0.line.2_a")).toBe(50000);
    expect(value("form-8995-a.0.line.2_b")).toBe(30000);
    expect(value("form-8995-a.0.line.4_a")).toBe(5000);
    expect(value("form-8995-a.0.line.4_b")).toBe(45000);
  });

  it("asks for the K-1 when the first trade has no wages and the second has", () => {
    const { pending } = evaluate([{ ...FERRY, w2Wages: undefined }, MILL]);
    expect(pending).toEqual([K1]);
  });

  it("adds the section 199A dividends of every entry; an entry with dividends only is no trade", () => {
    const { value, rows } = evaluate([
      { ...FERRY, section199ADividends: 480 },
      { section199ADividends: 120 },
    ]);
    expect(value("form-8995-a.1.line.28")).toBe(600);
    expect(rows).toHaveLength(1);
  });
});

describe("several trades and a loss limit", () => {
  const loss = (stockBasisAtStart: number): Case => ({
    boxes: [
      { box: "1", amount: -50000 },
      { box: "17", code: "V" },
    ],
    holding: { stockBasisAtStart },
  });

  it("takes both trades' QBI when the whole loss is allowed", () => {
    const { rows } = evaluate([trade("Ferry", -80000, 0), trade("Mill", 30000, 0)], loss(900000));
    expect(rows?.map((row) => row.statementQbi)).toEqual([-80000, 30000]);
  });

  it("is a gap when basis allows 10,000 of the 50,000 loss: the K-1 does not say whose it is", () => {
    const { rows, field } = evaluate(
      [trade("Ferry", -30000, 0), trade("Mill", -20000, 0)],
      loss(10000),
    );
    expect(rows?.map((row) => row.qbiGap)).toEqual([
      expect.stringContaining("does not say whose loss"),
      expect.stringContaining("does not say whose loss"),
    ]);
    expect(field("form-1040.line.13a")).toMatchObject({ ok: false });
  });

  it("is 0 for each trade when no part of the loss is allowed and every trade lost", () => {
    const { rows } = evaluate([trade("Ferry", -30000, 0), trade("Mill", -20000, 0)], loss(0));
    expect(rows?.map((row) => row.statementQbi)).toEqual([0, 0]);
    expect(rows?.map((row) => row.qbiGap)).toEqual([undefined, undefined]);
  });

  it("is a gap when no part of the loss is allowed and one trade had income", () => {
    const { rows } = evaluate([trade("Ferry", -80000, 0), trade("Mill", 30000, 0)], loss(0));
    expect(rows?.[1]?.qbiGap).toContain("does not say whose loss");
  });

  it("counts a carried qualified loss once, on the trade that stays on the form", () => {
    const { rows } = evaluate([trade("Counsel", 60000, 0, { specifiedService: true }), MILL], {
      holding: {
        carriedLosses: { basis: { ordinaryBusinessLoss: 7000 } },
        carriedQualifiedBusinessLoss: 7000,
      },
    });
    expect(rows?.map((row) => row.priorYearQbiLoss)).toEqual([undefined, 7000]);
  });
});

describe("several trades and an excess business loss (Form 461)", () => {
  const row = (statementQbi: number, statementRow?: number): QbiBusiness => ({
    factKey: K1,
    statementRow,
    kind: "passThrough",
    owner: "taxpayer",
    name: "Two Rivers",
    statementQbi,
    selfEmploymentShare: 0, // as the resolver sets it for an S corporation
  });
  const hold = (rows: QbiBusiness[]) =>
    excessBusinessLossHold(
      { "form-461.0.line.16_excess_business_loss": -174000 },
      {
        mustFile: {
          "form-461": { decisionKey: "form-461", value: true, derivation: undefined },
        },
        form461: {
          businessLosses: [{ key: K1, loss: 800000 }],
          gaps: {},
        } as unknown as QbiFilingInfo["form461"],
      },
      rows,
    );

  it("is a gap for a K-1 with two trades, and not for a K-1 with one", () => {
    expect(hold([row(-900000, 0), row(100000, 1)])).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("does not say whose loss"),
    });
    expect(hold([row(-800000)])).toBeUndefined();
  });
});

describe("an aggregation that names a K-1 with several trades", () => {
  it("is a gap on Schedule B (Form 8995-A)", () => {
    const other = makeSCorporationK1FactKey("one-river");
    const { field } = evaluate([FERRY, MILL], {
      extra: [
        fact(K1_CATEGORY, other, {
          form: "1120-S",
          entityName: "One River Inc.",
          entityEin: "00-0004344",
          boxes: [
            { box: "1", amount: 1000 },
            { box: "17", code: "V" },
          ],
          section199A: trade("Quay", 1000, 1000),
        }),
        fact(K1_CATEGORY, makeK1HoldingFactKey("one-river"), {
          owner: "taxpayer",
          materiallyParticipated: true,
          allInvestmentAtRisk: true,
          stockBasisAtStart: 10000,
        }),
        fact("self_employment", makeQbiAggregationFactKey("rivers"), {
          description: "River freight.",
          factors: ["same_products_or_services", "operated_in_coordination"],
          commonOwnership: true,
          changedFromPriorYear: false,
          businessKeys: [K1, other],
        }),
      ],
    });
    expect(field("form-8995-a-schedule-b.0.line.3_col_a_name_a")).toMatchObject({
      ok: false,
      reason: expect.stringContaining("several trades or businesses"),
    });
  });
});
