/* The statements of a broker and of a crypto exchange print their value, all of it and nothing else. */

import { describe, expect, it } from "vitest";
import type { BrokerSale } from "../../scenarios/documents/brokerSales.js";
import { consolidatedColumns } from "../../scenarios/documents/consolidatedColumns.js";
import { consolidatedLedger } from "../../scenarios/documents/consolidatedLedger.js";
import { PAGE_H, PAGE_W, type DrawnValue } from "../../scenarios/documents/draw.js";
import { form1099DaExchange } from "../../scenarios/documents/form1099Da.js";
import {
  drawDocument,
  type DocumentParties,
  type DrawLayout,
} from "../../scenarios/documents/layout.js";
import { EXTREME, LONG_PARTIES, ORDINARY, PARTIES, withSales } from "./brokerSamples.js";
import { EXCHANGE, EXTREME_EXCHANGE, withCoinSales } from "./exchangeSamples.js";

const TAX_YEAR = 2025;

interface Case {
  name: string;
  draw: () => ReturnType<typeof drawDocument>;
  value: { sales?: BrokerSale[] };
  parties: DocumentParties;
  pages: number;
}

const statement = <Value extends { sales?: BrokerSale[] }>(
  name: string,
  layout: DrawLayout<Value>,
  value: Value,
  parties: DocumentParties,
  pages: number,
): Case => ({
  name,
  draw: () => drawDocument(layout, value, parties, TAX_YEAR),
  value,
  parties,
  pages,
});

const CASES: Case[] = [
  statement("columns, ordinary", consolidatedColumns, ORDINARY, PARTIES, 5),
  statement("columns, extreme", consolidatedColumns, EXTREME, LONG_PARTIES, 3),
  statement("columns, no sales", consolidatedColumns, withSales(0), PARTIES, 1),
  statement("columns, 1 sale", consolidatedColumns, withSales(1), PARTIES, 2),
  statement("columns, 90 sales", consolidatedColumns, withSales(90), PARTIES, 5),
  statement("ledger, ordinary", consolidatedLedger, ORDINARY, PARTIES, 2),
  statement("ledger, extreme", consolidatedLedger, EXTREME, LONG_PARTIES, 2),
  statement("ledger, no sales", consolidatedLedger, withSales(0), PARTIES, 1),
  statement("ledger, 1 sale", consolidatedLedger, withSales(1), PARTIES, 1),
  statement("ledger, 90 sales", consolidatedLedger, withSales(90), PARTIES, 2),
  statement("exchange, ordinary", form1099DaExchange, EXCHANGE, PARTIES, 2),
  statement("exchange, extreme", form1099DaExchange, EXTREME_EXCHANGE, LONG_PARTIES, 1),
  statement("exchange, 40 sales", form1099DaExchange, withCoinSales(40), PARTIES, 2),
];

/* What a statement says in words, in a heading, or not at all. */
const NOT_A_PRINTED_VALUE = /\.(tradeId|box|kind|adjustmentCode|noShareCount)$/;

const FIELD_OF: Record<string, string> = { payerName: "issuer.name", payerTin: "issuer.tin" };

type Leaf = string | number | boolean;

function leaves(node: unknown, path: string): Array<[string, Leaf]> {
  if (node === undefined) return [];
  if (typeof node !== "object" || node === null) return [[path, node as Leaf]];
  return Object.entries(node).flatMap(([key, child]) =>
    leaves(child, path === "" ? key : `${path}.${key}`),
  );
}

/* Field name to value, for all that the document must print. */
function printedValues({ value, parties }: Case): Map<string, Leaf> {
  const all = [...leaves(value, ""), ...leaves(parties, "")]
    .filter(([path]) => !NOT_A_PRINTED_VALUE.test(path))
    .map(([path, leaf]): [string, Leaf] => [FIELD_OF[path] ?? path, leaf]);
  const printed = new Map(all);
  (value.sales ?? []).forEach((sale, index) => {
    // Only a plain wash sale prints the fact's adjustment. Codes B and D print what it comes from.
    if (sale.trade.adjustmentCode !== "W") printed.delete(`sales.${index}.trade.adjustmentAmount`);
  });
  return printed;
}

const amountOf = (text: string): number => {
  const digits = Number(text.replace(/[$,()-]/g, ""));
  return /^[-(]/.test(text) ? -digits : digits;
};

const says = (text: string, value: Leaf) =>
  typeof value === "number"
    ? amountOf(text) === value
    : typeof value === "boolean"
      ? text.includes("CORRECTED") === value
      : text === value;

/* Each amount of a sale, worked out here from the sale alone. */
function amountsOf({ trade, box, stockPlan, washSale, marketDiscount = 0 }: BrokerSale) {
  const code = trade.adjustmentCode ?? "";
  const reported = /box[ADGJ]$/.test(box);
  const wash = washSale ?? (code === "W" ? trade.adjustmentAmount! : 0);
  const pay = reported && code.includes("B") ? wash - trade.adjustmentAmount! : 0;
  const basis = stockPlan && !reported ? undefined : trade.costBasis;
  const adjustedBasis = (trade.costBasis ?? 0) + pay;
  return {
    proceeds: trade.proceeds,
    basis,
    marketDiscount,
    washSale: wash,
    gain: basis === undefined ? undefined : trade.proceeds - basis - marketDiscount + wash,
    ordinaryIncome: pay,
    adjustedBasis,
    adjustedGain: trade.proceeds - adjustedBasis + wash,
  };
}

const GROUPS: Record<string, RegExp> = { all: /./, short: /^partI\./, long: /^partII\./ };

function subtotalOf({ value }: Case, field: string): number {
  const [, list, name, key] = field.split(".") as [string, string, string, string];
  const at = value as unknown as Record<string, Array<{ kind: string; amount: number }>>;
  if (list !== "sales") {
    const paid = at[list]!.filter((payment) => payment.kind === name);
    return paid.reduce((total, payment) => total + payment.amount, 0);
  }
  const sales = value.sales ?? [];
  const of = /^\d+$/.test(name)
    ? [sales[Number(name)]!]
    : sales.filter((sale) => (GROUPS[name] ?? new RegExp(`${name}$`)).test(sale.box));
  return of.reduce((total, sale) => {
    const amount = amountsOf(sale)[key as keyof ReturnType<typeof amountsOf>];
    if (amount === undefined) throw new Error(`${field} is not known for every sale`);
    return total + amount;
  }, 0);
}

const overlap = (one: DrawnValue, other: DrawnValue) => {
  const [x1, y1, w1, h1] = one.box;
  const [x2, y2, w2, h2] = other.box;
  return x1 < x2 + w2 && x2 < x1 + w1 && y1 < y2 + h2 && y2 < y1 + h1;
};

describe.each(CASES)("$name", (sample) => {
  it("prints every value, and no value that it was not given", async () => {
    const { drawn } = await sample.draw();
    const expected = printedValues(sample);
    const given = drawn.filter((entry) => !entry.field.startsWith("subtotal."));
    expect([...new Set(given.map((entry) => entry.field))].sort()).toEqual(
      [...expected.keys()].sort(),
    );
    expect(given.filter((entry) => !says(entry.text, expected.get(entry.field)!))).toEqual([]);
  });

  it("adds up", async () => {
    const { drawn } = await sample.draw();
    for (const { field, text } of drawn.filter((entry) => entry.field.startsWith("subtotal."))) {
      expect(amountOf(text), field).toBeCloseTo(subtotalOf(sample, field), 2);
    }
  });

  it("names the account and the payer on every page", async () => {
    const { drawn } = await sample.draw();
    const pagesWith = (field: string) => [
      ...new Set(drawn.filter((entry) => entry.field === field).map((entry) => entry.page)),
    ];
    const pages = Array.from({ length: sample.pages }, (_, index) => index + 1);
    expect(pagesWith("accountNumber")).toEqual(pages);
    expect(pagesWith("issuer.name")).toEqual(pages);
  });

  it("stays on the page, and no value covers another", async () => {
    const { drawn } = await sample.draw();
    for (const entry of drawn) {
      const [left, top, width, height] = entry.box;
      expect(left, entry.field).toBeGreaterThanOrEqual(24);
      expect(left + width, entry.field).toBeLessThanOrEqual(PAGE_W - 24);
      expect(top, entry.field).toBeGreaterThanOrEqual(20);
      expect(top + height, entry.field).toBeLessThanOrEqual(PAGE_H - 20);
    }
    for (let page = 1; page <= sample.pages; page++) {
      const onPage = drawn.filter((entry) => entry.page === page);
      onPage.forEach((one, index) => {
        const covered = onPage.slice(index + 1).filter((other) => overlap(one, other));
        expect(covered, one.field).toEqual([]);
      });
    }
  });

  it("gives the same bytes each time", async () => {
    const [first, second] = [await sample.draw(), await sample.draw()];
    expect(Buffer.from(first.pdf).equals(Buffer.from(second.pdf))).toBe(true);
  });
});

describe("a value that does not agree with itself", () => {
  it("stops when the payments do not add up to a box", async () => {
    const wrong = { ...ORDINARY, dividends: { ...ORDINARY.dividends, box5: 9 } };
    for (const layout of [consolidatedColumns, consolidatedLedger]) {
      await expect(drawDocument(layout, wrong, PARTIES, TAX_YEAR)).rejects.toThrow("box5");
    }
  });

  it("stops when two codes share one amount and box 1g is not stated", async () => {
    const [sale] = withSales(1).sales!;
    const trade = { ...sale!.trade, adjustmentCode: "BW", adjustmentAmount: -50 };
    const wrong = { ...ORDINARY, sales: [{ ...sale!, trade }] };
    await expect(drawDocument(consolidatedColumns, wrong, PARTIES, TAX_YEAR)).rejects.toThrow(
      "washSale",
    );
  });
});
