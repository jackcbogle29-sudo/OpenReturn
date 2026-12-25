/*
 * Who files Schedule D (540): "only if there is a difference between your
 * California and federal capital gains and losses"
 * (ca-540-sched-d-inst-2025::sec::purpose::b01). And what the engine prints
 * when it files: line 1 rows past 22, a sale with a federal adjustment, and
 * Schedule CA line 7a with no Schedule D (540). Built on the rosalind facts.
 */

import { describe, expect, it } from "vitest";
import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  correctBasisKeyOf,
  makeCaliforniaBasisFactKey,
  makeRealEstateSaleFactKey,
  makeTradeFactKey,
  type TradeFactValue,
} from "../../../../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../../../../src/facts/rows.js";
import { evaluateScenario } from "../../../../../src/index.js";
import { makeResolverInputs } from "../../../../../src/resolverInputs.js";
import {
  ADJUSTED_SALE_GAP,
  MORE_ROWS_GAP,
} from "../../../../../src/state/ca/schedule-d-ca/lines.js";
import { resolveScheduleDCaInfo } from "../../../../../src/state/ca/schedule-d-ca/resolveInfo.js";
import { rosalindScenario as base } from "../../../../scenarios/synthetic/rosalind/index.js";

const BROKER = "summit-brokerage";
const withoutCarryover = base.facts.filter((fact) => fact.key !== CA_CAPITAL_LOSS_CARRYOVER_KEY);

const numberFact = (key: string, value: number): TaxFactRow => ({
  ...base.facts[0],
  id: `f-${key}`,
  category: "capital_gains",
  key,
  value,
});

const tradeFact = (trade: TradeFactValue): TaxFactRow => ({
  ...base.facts[0],
  id: `f-${trade.tradeId}`,
  category: "investment_income",
  key: makeTradeFactKey(BROKER, trade.tradeId),
  value: trade,
});

function resolve(facts: TaxFactRow[], decisions: AIDecisionRow[] = base.decisions) {
  return resolveScheduleDCaInfo(
    makeResolverInputs({
      facts: facts.map(({ key, value, category }) => ({ key, value, category })),
      decisions: decisions.map(({ decisionKey, decision }) => ({ decisionKey, decision })),
    }),
  );
}

const files = (facts: TaxFactRow[], decisions?: AIDecisionRow[]) =>
  resolve(facts, decisions).mustFile?.["schedule-d-ca"]?.value;

function evaluate(facts: TaxFactRow[]) {
  const result = evaluateScenario({
    filing: { id: "schedule-d-ca-test", taxYear: base.taxYear },
    facts,
    decisions: base.decisions,
    authEmail: null,
  });
  return (formId: string, fieldId: string) => {
    const form = result.forms.get(formId);
    if (form?.mustFile.ok && form.mustFile.value === false) return "not filed";
    const field = form?.fields.find((each) => each.fieldId === fieldId);
    if (!field) return "missing";
    if (field.result.ok) return field.result.value;
    return field.result.unsupported ? `unsupported: ${field.result.reason}` : undefined;
  };
}

describe("Schedule D (540) must-file", () => {
  it("files when the California carryover is not the federal one", () => {
    expect(files(base.facts)).toBe(true);
  });

  it("files nothing for a return with only capital gains and no difference", () => {
    expect(files(withoutCarryover)).toBe(false);
    expect(resolve(withoutCarryover).scheduleDCaFigures).toBeUndefined();
  });

  it("files nothing when the California carryover equals the federal carryovers", () => {
    const facts = [
      ...base.facts.filter((fact) => fact.key !== CA_CAPITAL_LOSS_CARRYOVER_KEY),
      numberFact(CAPITAL_LOSS_CARRYOVER_KEYS.shortTerm, 1000),
      numberFact(CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, 1500),
      numberFact(CA_CAPITAL_LOSS_CARRYOVER_KEY, 2500),
    ];
    expect(files(facts)).toBe(false);
  });

  it("files for a sale whose California basis differs, and not for an equal one", () => {
    const differs = numberFact(makeCaliforniaBasisFactKey(BROKER, "smt-d-01"), 7000);
    const equal = numberFact(makeCaliforniaBasisFactKey(BROKER, "smt-d-01"), 8000);
    expect(files([...withoutCarryover, differs])).toBe(true);
    expect(files([...withoutCarryover, equal])).toBe(false);
    const row = resolve([...withoutCarryover, differs]).scheduleDCaFigures?.line1[0];
    expect(row).toMatchObject({ basis: 7000, gain: 5000 });
  });

  it("files nothing without Form 540, and an explicit false wins", () => {
    const no540 = base.decisions.filter(
      (decision) => decision.decisionKey !== "decisions.scope.must_file_ca_540",
    );
    expect(files(base.facts, no540)).toBe(false);
    const optOut = {
      ...base.decisions[0],
      decisionKey: "decisions.scope.must_file_schedule_d_ca",
      decision: false,
    };
    expect(files(base.facts, [...base.decisions, optOut])).toBe(false);
  });

  it("asks for the California carryover when it files with a federal carryover and no California amount", () => {
    const facts = [
      ...withoutCarryover,
      numberFact(CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, 1500),
      numberFact(makeCaliforniaBasisFactKey(BROKER, "smt-d-01"), 7000),
    ];
    const info = resolve(facts);
    expect(info.missingInputs?.["schedule-d-ca"]).toEqual([CA_CAPITAL_LOSS_CARRYOVER_KEY]);
    expect(info.scheduleDCaFigures?.line7).toBeUndefined();
  });
});

describe("Schedule D (540) when it files", () => {
  it("prints no row past 22 sales, and still totals every sale", () => {
    const extra = Array.from({ length: 21 }, (_, index) =>
      tradeFact({
        tradeId: `smt-x-${index}`,
        description: "DELTA CO",
        quantity: 1,
        dateAcquired: "01/02/20",
        dateSold: "03/03/25",
        proceeds: 200,
        costBasis: 100,
      }),
    );
    const line = evaluate([...base.facts, ...extra]);
    expect(line("schedule-d-ca", "schedule-d-ca.0.line.1a.gain")).toBe(
      `unsupported: ${MORE_ROWS_GAP}`,
    );
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.1v.description")).toBe(
      `unsupported: ${MORE_ROWS_GAP}`,
    );
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.4")).toBe(5800 + 21 * 100);
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.12a")).toBe(2500);
  });

  const adjusted = (changes: Partial<TradeFactValue>) =>
    tradeFact({
      tradeId: "smt-w-01",
      description: "EPSILON INC",
      quantity: 10,
      dateAcquired: "01/02/24",
      dateSold: "03/03/25",
      proceeds: 900,
      costBasis: 1000,
      ...changes,
    });

  it("is unsupported past line 3 for a sale with a federal adjustment of another code", () => {
    for (const adjustmentCode of ["E", "EW", "H"]) {
      const sale = adjusted({ adjustmentCode, adjustmentAmount: -20 });
      const line = evaluate([...base.facts, sale]);
      expect(line("schedule-d-ca", "schedule-d-ca.3.line.3")).toBe(800);
      expect(line("schedule-d-ca", "schedule-d-ca.3.line.8")).toBe(
        `unsupported: ${ADJUSTED_SALE_GAP}`,
      );
      expect(line("schedule-ca", "schedule-ca.0.line.7a_subtractions")).toBe(
        `unsupported: ${ADJUSTED_SALE_GAP}`,
      );
    }
  });

  it("leaves out a wash sale loss, as the federal return does (code W)", () => {
    const before = Number(evaluate(base.facts)("schedule-d-ca", "schedule-d-ca.3.line.8"));
    /* A $100 loss: all of it, then $40 of it, is not allowed. */
    for (const [adjustmentCode, adjustmentAmount, gain] of [
      ["W", 100, 0],
      ["TW", 40, -60],
    ] as const) {
      const line = evaluate([...base.facts, adjusted({ adjustmentCode, adjustmentAmount })]);
      expect(line("schedule-d-ca", "schedule-d-ca.3.line.8")).toBe(before + gain);
    }
    /* A California basis makes another loss, and no text gives its part. */
    const own = numberFact(makeCaliforniaBasisFactKey(BROKER, "smt-w-01"), 980);
    const washSale = adjusted({ adjustmentCode: "W", adjustmentAmount: 100 });
    expect(
      evaluate([...base.facts, washSale, own])("schedule-d-ca", "schedule-d-ca.3.line.8"),
    ).toBe(`unsupported: ${ADJUSTED_SALE_GAP}`);
  });

  it("takes the correct basis of a sale with code B alone (Form 8949 column (g))", () => {
    const sale = {
      tradeId: "smt-b-01",
      description: "EPSILON INC",
      quantity: 10,
      dateAcquired: "01/02/24",
      dateSold: "03/03/25",
      proceeds: 1500,
      costBasis: 1000,
    };
    const key = makeTradeFactKey(BROKER, sale.tradeId);
    const correctBasis = numberFact(correctBasisKeyOf(key), 1200);
    const line = evaluate([...base.facts, tradeFact(sale), correctBasis]);
    const before = evaluate(base.facts)("schedule-d-ca", "schedule-d-ca.3.line.8");
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.8")).toBe(Number(before) + 300);

    const twoCodes = tradeFact({ ...sale, adjustmentCode: "E", adjustmentAmount: -20 });
    const gap = evaluate([...base.facts, twoCodes, correctBasis]);
    expect(gap("schedule-d-ca", "schedule-d-ca.3.line.8")).toBe(
      `unsupported: ${ADJUSTED_SALE_GAP}`,
    );
  });

  /* Decision schedule-d-ca-1: the federal column (h), with columns (b) and (c) blank. */
  it("a home sale's row is its federal gain after the exclusion", () => {
    const mainHome = {
      ownershipTestMet: true,
      useTestMet: true,
      excludedGainOnAnotherHomeWithinTwoYears: false,
      depreciationAfterMay1997: 0,
      nonqualifiedUseAfter2008: false,
    };
    const home = (change: object) => ({
      ...numberFact(makeRealEstateSaleFactKey("elm"), 0),
      value: {
        description: "12 Elm St, Oakland, CA",
        dateAcquired: "06/16/2014",
        dateSold: "07/18/2025",
        grossProceeds: 900000,
        basis: 500000,
        sellingExpenses: 60000,
        use: "main_home",
        mainHome,
        ...change,
      },
    });
    const elmRow = (change: object, more: TaxFactRow[] = []) =>
      resolve([...base.facts, home(change), ...more]).scheduleDCaFigures?.line1.find(
        (row) => row.description === "12 Elm St, Oakland, CA",
      );
    // 900,000 − 60,000 − 500,000 = 340,000, less 250,000.
    expect(elmRow({})).toMatchObject({ salesPrice: undefined, basis: undefined, gain: 90000 });
    expect(elmRow({})?.gap).toBeUndefined();
    const unknown = { ...mainHome, vacantLandOrRemainderInterest: true };
    expect(elmRow({ mainHome: unknown })?.gap).toContain("vacant land");
    const basis = numberFact(makeCaliforniaBasisFactKey("real-estate", "real-estate-elm"), 480000);
    expect(elmRow({}, [basis])?.gap).toBe(ADJUSTED_SALE_GAP);
  });

  it("leaves Schedule CA line 7a columns B and C unsupported with no Schedule D (540)", () => {
    const line = evaluate(withoutCarryover);
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.10")).toBe("not filed");
    expect(String(line("schedule-ca", "schedule-ca.0.line.7a_subtractions"))).toMatch(
      /^unsupported: /,
    );
    expect(String(line("schedule-ca", "schedule-ca.0.line.7a_additions"))).toMatch(
      /^unsupported: /,
    );
  });

  it("takes line 10 as 0 when the federal return has no capital gain or loss", () => {
    const noSales = base.facts.filter(
      (fact) => !fact.key.includes(".trades.") && !fact.key.endsWith(".dividends"),
    );
    const line = evaluate(noSales);
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.10")).toBe(0);
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.11")).toBe(-2500);
    expect(line("schedule-d-ca", "schedule-d-ca.3.line.12a")).toBe(2500);
  });
});
