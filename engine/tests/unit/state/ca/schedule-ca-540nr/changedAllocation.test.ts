/*
 * A part-year resident answers once per Schedule CA (540NR) line, not per
 * document. The app sends the earlier versions too, newest first.
 */
import { describe, expect, it } from "vitest";
import {
  caCaliforniaAmountKey,
  makeCaliforniaBasisFactKey,
  makeDividendFactKey,
  makeInterestFactKey,
  makeTradeFactKey,
  makeW2FactKey,
  type CaStatedAmountLine,
  type TaxFactRow,
} from "../../../../../src/facts/index.js";
import { evaluateScenario, pendingInputs } from "../../../../../src/index.js";
import { nildraScenario as base } from "../../../../scenarios/synthetic/nildra/index.js";

const keyOf = caCaliforniaAmountKey;
const fact = (day: number, category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0],
  id: `f-${key}-${day}`,
  createdAt: `2026-12-${day}T00:00:00Z`,
  category,
  key,
  value,
});
const answer = (day: number, line: CaStatedAmountLine, value: number) =>
  fact(day, "state_local_tax", keyOf(line), value);
const wages = base.facts.filter(
  (row) =>
    ["wages", "identity", "health_coverage"].includes(row.category) || row.key === keyOf("1a"),
);
const extraW2 = fact(12, "wages", makeW2FactKey("second-ca"), {
  employerName: "Second CA",
  employerEin: "00-0005690",
  box1: 20_000,
  box2: 0,
  box15: "CA",
  box16: 20_000,
});
const interest = fact(10, "investment_income", makeInterestFactKey("bank"), {
  payerName: "Bank",
  box1: 500,
});
const broker = "harbor-light-brokerage";
const dividend = base.facts.find((row) => row.key === makeDividendFactKey(broker))!;
const sale = (day: number, tradeId: string, proceeds: number, costBasis: number) =>
  fact(day, "investment_income", makeTradeFactKey(broker, tradeId), {
    tradeId,
    description: "Ferry Co",
    quantity: 100,
    dateAcquired: "05/04/2016",
    dateSold: "10/15/2025",
    proceeds,
    costBasis,
  });
const firstSale = sale(10, "hlb-d-01", 15_000, 6000);
const secondSale = sale(12, "hlb-d-02", 25_000, 5000);
const change = (day: number, row: TaxFactRow, values: object) =>
  fact(day, row.category, row.key, { ...(row.value as object), ...values });

function evaluate(facts: TaxFactRow[]) {
  const result = evaluateScenario({
    filing: { id: "allocation", taxYear: base.taxYear },
    facts,
    decisions: base.decisions,
  });
  const value = (form: string, id: string) => {
    const field = result.forms
      .get(form)
      ?.fields.find((each) => each.fieldId === `${form}.${id}`)?.result;
    return field?.ok ? field.value : undefined;
  };
  return {
    pending: pendingInputs(result).pendingFacts.filter((key) =>
      key.startsWith("ca_540nr.california_amount."),
    ),
    agi: value("form-540nr", "1.line.32_ca_agi"),
    tax: value("form-540nr", "2.line.74_total_tax"),
  };
}

const open = (line: CaStatedAmountLine) => ({
  pending: [keyOf(line)],
  agi: undefined,
  tax: undefined,
});

describe("Schedule CA (540NR) column E after a later document", () => {
  it("does not use $36,000 of CA wages after the next W-2 arrives", () => {
    const later = [extraW2, ...base.facts];
    expect(evaluate(base.facts)).toEqual({ pending: [], agi: 33800, tax: 1877 });
    // A later answer can confirm the same amount. Only the filer can say where the wages were earned.
    expect(evaluate([answer(13, "1a", 36_000), ...later])).toEqual({
      pending: [],
      agi: 33_800,
      tax: 2067,
    });
    // Schedule X gives $8,314 on $127,694. ($53,800 - $2,301) × .0651 less $62.
    expect(evaluate([answer(13, "1a", 56_000), ...later])).toEqual({
      pending: [],
      agi: 53_800,
      tax: 3291,
    });
    expect(evaluate(later)).toEqual(open("1a"));
  });

  it("asks for line 7a again after another $20,000 stock gain", () => {
    const before = [answer(11, "7a", 9000), firstSale, ...wages];
    const later = [secondSale, ...before];
    expect(evaluate(before)).toEqual({ pending: [], agi: 45_000, tax: 2630 });
    expect(evaluate([answer(13, "7a", 9000), ...later])).toEqual({
      pending: [],
      agi: 45_000,
      tax: 2851,
    });
    // Schedule X gives $9,207 on $137,294. ($65,000 - $2,593) × .0671 less $70.
    expect(evaluate([answer(13, "7a", 29_000), ...later])).toEqual({
      pending: [],
      agi: 65_000,
      tax: 4118,
    });
    expect(evaluate(later)).toEqual(open("7a"));
  });

  const original = [answer(11, "2b", 100), interest, ...base.facts];
  it.each([
    [
      "2b",
      fact(12, "investment_income", makeInterestFactKey("second"), {
        payerName: "Second",
        box1: 50,
      }),
    ],
    ["2b", change(12, interest, { box1: 650 })],
    ["2b", change(12, interest, { box10: 100 })],
    [
      "3b",
      fact(12, "investment_income", makeDividendFactKey("second"), {
        payerName: "Second",
        box1a: 200,
      }),
    ],
    ["3b", change(12, dividend, { box1a: 3200 })],
    ["7a", change(12, dividend, { box2a: 3700 })],
    ["7a", fact(12, "capital_gains", makeCaliforniaBasisFactKey(broker, "hlb-d-02"), 22_000)],
  ] as const)("asks only %s for the changed document (case %#)", (line, changed) => {
    expect(evaluate([changed, ...original])).toEqual(open(line));
  });

  it("reopens an explicit zero, accepts a new zero and ignores subsequent identical reads", () => {
    const updated = change(13, interest, { box1: 600 });
    const before = [updated, answer(12, "2b", 0), ...original];
    expect(evaluate(before)).toEqual(open("2b"));
    expect(
      evaluate([change(16, updated, {}), change(15, updated, {}), answer(14, "2b", 0), ...before])
        .pending,
    ).toEqual([]);
  });

  it("compares the current document with the one at the answer, not the previous read", () => {
    const before = [answer(13, "1a", 56_000), extraW2, ...base.facts];
    const corrected = change(14, extraW2, { box1: 25_000 });
    expect(evaluate([change(15, corrected, {}), corrected, ...before])).toEqual(open("1a"));
    expect(evaluate([change(16, extraW2, {}), corrected, ...before]).pending).toEqual([]);
  });

  it("drops the answer after taking back a second W-2", () => {
    const before = [answer(13, "1a", 56_000), extraW2, ...base.facts];
    const withdrawn = change(14, extraW2, { box1: 0, box16: 0 });
    expect(evaluate([withdrawn, ...before])).toEqual(open("1a"));
    expect(evaluate([answer(15, "1a", 36_000), withdrawn, ...before])).toEqual({
      pending: [],
      agi: 33_800,
      tax: 1877,
    });
  });

  it("ignores repeated reads, changed withholding, qualified dividends and an unrelated W-2 box", () => {
    const before = [
      answer(13, "1a", 56_000),
      answer(13, "7a", 9000),
      extraW2,
      answer(11, "2b", 100),
      firstSale,
      interest,
      ...wages,
    ];
    expect(
      evaluate([
        change(15, interest, { box4: 10 }),
        change(15, extraW2, { box2: 700 }),
        change(15, firstSale, { federalIncomeTaxWithheld: 40 }),
        change(14, extraW2, {}),
        ...before,
      ]).pending,
    ).toEqual([]);
    expect(
      evaluate([change(15, dividend, { box1b: 2000 }), change(14, dividend, {}), ...original])
        .pending,
    ).toEqual([]);
  });

  it("the stock worksheet waits when a new loss offsets the first gain", () => {
    const before = [
      change(12, secondSale, { costBasis: 34_000 }),
      answer(11, "7a", 9000),
      firstSale,
      ...wages,
    ];
    expect(evaluate(before)).toEqual(open("7a"));
    expect(evaluate([answer(13, "7a", 0), ...before]).agi).toBe(36_000);
  });

  it("wages that offset each other on different statements still need confirmation", () => {
    const first = base.facts.find((row) => row.key === makeW2FactKey("point-loma-marine"))!;
    const other = base.facts.find((row) => row.key === makeW2FactKey("willamette-gearworks"))!;
    expect(
      evaluate([
        change(13, first, { box1: 35_000 }),
        change(12, other, { box1: 79_000 }),
        ...base.facts,
      ]),
    ).toEqual(open("1a"));
  });

  it("removes the stale amount without asking when no taxable interest remains", () => {
    expect(evaluate([change(12, interest, { box1: 0 }), ...original])).toEqual({
      pending: [],
      agi: 33_800,
      tax: 1877,
    });
  });

  it("takes the wash sale adjustment as recorded by the 1099-B reader", () => {
    const loss = change(10, firstSale, { costBasis: 16_000 });
    const before = [answer(11, "7a", -1000), loss, ...wages];
    const corrected = change(12, loss, { adjustmentCode: "W", adjustmentAmount: 600 });
    expect(evaluate([corrected, ...before]).pending).toEqual([keyOf("7a")]);
    expect(
      evaluate([change(14, corrected, {}), answer(13, "7a", -400), corrected, ...before]).pending,
    ).toEqual([]);
  });

  it("a corrected then restored California basis is the same as at the answer", () => {
    const key = makeCaliforniaBasisFactKey(broker, "hlb-d-02");
    expect(
      evaluate([
        fact(12, "capital_gains", key, 26_000),
        fact(11, "capital_gains", key, 22_000),
        ...base.facts,
      ]),
    ).toEqual({ pending: [], agi: 33_800, tax: 1877 });
  });

  it("a correction to stock basis changes line 7a even without a new sale", () => {
    const before = [answer(11, "7a", 9000), firstSale, ...wages];
    expect(evaluate([change(12, firstSale, { costBasis: 7000 }), ...before])).toEqual(open("7a"));
  });
});
