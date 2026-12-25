/*
 * Nildra's $114,000 wages and two new long-term 1099-B sales. All sales
 * after the move in the part-year cases, with the California amounts
 * stated separately on Schedule CA (540NR), column E.
 */
import { describe, expect, it } from "vitest";
import {
  CA_RESIDENCY_FACT_KEYS,
  caCaliforniaAmountKey,
  makeCaliforniaBasisFactKey,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type Form8949Box,
  type TradeFactValue,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { evaluateScenario } from "../../../../../src/index.js";
import { nildraScenario as base } from "../../../../scenarios/synthetic/nildra/index.js";

const BROKER = "harbor-light-brokerage";
const RESIDENT: Record<string, string | boolean> = {
  "decisions.scope.ca_residency": "full_year",
  "decisions.scope.must_file_540nr": false,
  "decisions.scope.must_file_ca_540": true,
};

const fact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0],
  id: `f-${key}`,
  category,
  key,
  value,
});

const stock: TradeFactValue = {
  tradeId: "hlb-d-02",
  description: "BAY STOCK",
  quantity: 1000,
  dateAcquired: "01/02/2020",
  dateSold: "10/10/2025",
  proceeds: 5000,
  costBasis: 6000,
};
const wash = { ...stock, adjustmentCode: "W", adjustmentAmount: 123 };
const corrected = { ...stock, adjustmentCode: "B", adjustmentAmount: 100 };

function sale(trade: TradeFactValue, basis?: number) {
  const facts = [fact("investment_income", makeTradeFactKey(BROKER, trade.tradeId), trade)];
  if (basis !== undefined) {
    facts.push(fact("capital_gains", makeCaliforniaBasisFactKey(BROKER, trade.tradeId), basis));
  }
  return facts;
}

const saleA = sale(
  { ...stock, tradeId: "hlb-d-01", description: "ASH STOCK", proceeds: 15000 },
  7000,
);

function evaluate(
  sales: TaxFactRow[],
  californiaAmount?: number,
  box: Form8949Box = "partII.boxD",
) {
  const partYear = californiaAmount !== undefined;
  const facts = base.facts.filter(
    ({ category, key }) =>
      category === "wages" ||
      category === "health_coverage" ||
      (category === "identity" && (partYear || key !== CA_RESIDENCY_FACT_KEYS.taxpayer)) ||
      (partYear && key === caCaliforniaAmountKey("1a")),
  );
  if (partYear) facts.push(fact("state_local_tax", caCaliforniaAmountKey("7a"), californiaAmount));
  const result = evaluateScenario({
    filing: { id: "stock-sale", taxYear: 2025 },
    facts: [...facts, ...sales],
    decisions: base.decisions.map((row) => {
      if (row.decisionKey === makeForm8949BoxDecisionKey(stock.tradeId))
        return { ...row, decision: box };
      return partYear ? row : { ...row, decision: RESIDENT[row.decisionKey] ?? row.decision };
    }),
    authEmail: null,
  });
  return (fieldId: string) => {
    const form = result.forms.get(fieldId.split(".")[0]);
    if (form?.mustFile.ok && !form.mustFile.value) return "not filed";
    const field = form?.fields.find((each) => each.fieldId === fieldId);
    if (!field) throw new Error(`No such field: ${fieldId}`);
    if (field.result.ok) return field.result.value;
    return field.result.unsupported ? `unsupported: ${field.result.reason}` : undefined;
  };
}

describe("Schedule D (540), adjusted stock", () => {
  it.each([
    [wash, 5877, 877, 7019],
    [corrected, 5900, 900, 7017],
    [stock, 6000, 1000, 7008],
  ] as const)("combines a distinct California basis with %o", (trade, cost, loss, tax) => {
    const line = evaluate([...saleA, ...sale(trade)]);
    expect(line("form-1040.line.7a")).toBe(9000 - loss);
    expect(line("schedule-d-ca.0.line.1a.gain")).toBe(8000);
    expect(line("schedule-d-ca.0.line.1b.sales_price")).toBe(5000);
    expect(line("schedule-d-ca.0.line.1b.cost_basis")).toBe(cost);
    expect(line("schedule-d-ca.0.line.1b.loss")).toBe(loss);
    expect(line("schedule-d-ca.3.line.8")).toBe(8000 - loss);
    expect(line("schedule-d-ca.3.line.12a")).toBe(1000);
    expect(line("form-540.line.17_ca_agi")).toBe(122000 - loss);
    expect(line("form-540.line.64_total_tax")).toBe(tax);
  });

  it.each([
    [wash, undefined],
    [wash, 6000],
    [corrected, undefined],
    [corrected, 5900],
    [corrected, 5900.12],
  ] as const)("no resident schedule when federal and California agree (%o)", (trade, basis) => {
    expect(evaluate(sale(trade, basis))("schedule-d-ca.3.line.8")).toBe("not filed");
  });

  it.each([
    [6500, 6217],
    [6000, 6264],
  ])(
    "uses a stated $%i California basis once, comparing against the corrected $5,900",
    (cost, tax) => {
      const line = evaluate(sale(corrected, cost));
      expect(line("form-1040.line.7a")).toBe(-900);
      expect(line("schedule-d-ca.0.line.1a.cost_basis")).toBe(cost);
      expect(line("schedule-d-ca.3.line.12a")).toBe(cost - 5900);
      expect(line("form-540.line.64_total_tax")).toBe(tax);
    },
  );
});

describe("Schedule D (540NR), adjusted stock", () => {
  it.each([
    [{ ...wash, adjustmentCode: "W, B", adjustmentAmount: 100 }, "partII.boxD", 900],
    [{ ...wash, adjustmentCode: "BW", adjustmentAmount: 0 }, "partII.boxD", 1000],
    [wash, "partII.boxJ", 877],
    [{ ...wash, noShareCount: true, quantity: undefined }, "partII.boxD", 877],
  ] as const)("keeps the federal loss for %o in %s", (trade, box, loss) => {
    const line = evaluate(sale(trade), -loss, box);
    expect(line("form-1040.line.7a")).toBe(-loss);
    expect(line("schedule-d-540nr.0.line.11")).toBe(-loss);
  });

  it("keeps the loss when W reports zero and the basis agrees", () => {
    const rows = sale({ ...wash, adjustmentAmount: 0 }, 6000);
    expect(evaluate(rows)("schedule-d-ca.3.line.8")).toBe("not filed");
    expect(evaluate(rows, -1000)("schedule-d-540nr.0.line.11")).toBe(-1000);
  });

  it("keeps a noncovered sale's corrected cost in (e) with B and zero in (g)", () => {
    const noncovered = { ...corrected, costBasis: 5900, adjustmentAmount: 0 };
    const line = evaluate(sale(noncovered), -900, "partII.boxE");
    expect(line("form-1040.line.7a")).toBe(-900);
    expect(line("schedule-d-540nr.0.line.1a.cost_basis")).toBe(5900);
    expect(line("schedule-d-540nr.0.line.11")).toBe(-900);
    expect(line("form-540nr.2.line.74_total_tax")).toBe(1946);
  });
  it.each([
    [wash, undefined, 877, 1946],
    [wash, 6000, 877, 1946],
    [corrected, undefined, 900, 1946],
    [corrected, 6500, 1500, 1905],
  ] as const)("carries %o through to California tax", (trade, basis, loss, tax) => {
    const line = evaluate(sale(trade, basis), -loss);
    expect(line("form-1040.line.7a")).toBe(-1000 + trade.adjustmentAmount);
    expect(line("schedule-d-540nr.0.line.1a.cost_basis")).toBe(5000 + loss);
    expect(line("schedule-d-540nr.0.line.1a.loss")).toBe(loss);
    expect(line("schedule-d-540nr.0.line.8")).toBe(-loss);
    expect(line("schedule-d-540nr.0.line.11")).toBe(-loss);
    expect(line("form-540nr.1.line.32_ca_agi")).toBe(36000 - loss);
    expect(line("form-540nr.2.line.74_total_tax")).toBe(tax);
  });

  it.each([
    [wash, 123.5, 5877],
    [wash, 123.01, 5878],
    [corrected, 100.01, 5901],
    [corrected, 100.5, 5900],
    [corrected, -100.5, 6102],
  ] as const)("rounds each column separately for %o with (g) %d", (trade, amount, basis) => {
    const rounded = { ...trade, proceeds: 5000.5, costBasis: 6000.5, adjustmentAmount: amount };
    const line = evaluate(sale(rounded), 5001 - basis);
    expect(line("form-1040.line.7a")).toBe(5001 - basis);
    expect(line("schedule-d-540nr.0.line.1a.sales_price")).toBe(5001);
    expect(line("schedule-d-540nr.0.line.1a.cost_basis")).toBe(basis);
    expect(line("schedule-d-540nr.0.line.11")).toBe(5001 - basis);
  });
});

describe("A stock adjustment the California schedule cannot figure", () => {
  it.each([
    [wash, 6500, /code W.*California basis/i],
    /*
     * The shares break even federally. The federal zero tells us nothing
     * about which shares carry the $1,500 loss in California.
     */
    [{ ...wash, costBasis: 5000, adjustmentAmount: 0 }, 6500, /code W.*California basis/i],
    [{ ...wash, adjustmentCode: "E" }, undefined, /code E/i],
    [{ ...wash, adjustmentCode: "V" }, undefined, /"V"/],
    [{ ...corrected, adjustmentAmount: undefined }, undefined, /code B/i],
  ] as const)("names the reason on both schedules for %o", (trade, basis, reason) => {
    const rows = sale(trade, basis);
    const resident = evaluate([...saleA, ...rows]);
    const partYear = evaluate(rows, 0);
    expect(resident("schedule-d-ca.3.line.8")).toMatch(reason);
    expect(partYear("schedule-d-540nr.0.line.11")).toMatch(reason);
    expect(resident("form-540.line.64_total_tax")).not.toEqual(expect.any(Number));
    expect(partYear("form-540nr.2.line.74_total_tax")).not.toEqual(expect.any(Number));
  });
});
