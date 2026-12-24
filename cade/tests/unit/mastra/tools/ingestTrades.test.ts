import { describe, expect, it } from "vitest";
import {
  TradeInputSchema,
  uniqueTradeId,
} from "../../../../src/mastra/tools/ingest/ingestTrades.js";
import { adjustmentWithWashSale } from "../../../../src/mastra/tools/ingest/washSale.js";

describe("uniqueTradeId", () => {
  it("keeps an id no earlier lot used", () => {
    expect(uniqueTradeId("acme-2025-03-04-q10", new Set())).toBe("acme-2025-03-04-q10");
  });

  it("numbers a second and third lot sold the same day in the same quantity", () => {
    const base = "acme-2025-03-04-q10";
    const used = new Set([base]);
    expect(uniqueTradeId(base, used)).toBe(`${base}-2`);
    used.add(`${base}-2`);
    expect(uniqueTradeId(base, used)).toBe(`${base}-3`);
  });
});

describe("TradeInputSchema", () => {
  it("refuses a sale date that is not MM/DD/YY, which the engine cannot read", () => {
    const { dateSold } = TradeInputSchema.shape;
    const others = ["2025-03-14", "2025/03/14", "20250314", "03-14-2025", "14/03/2025", "3/14/025"];
    for (const date of others) {
      const { error } = dateSold.safeParse(date);
      expect(error?.issues[0]?.message, date).toContain("MM/DD/YY");
    }
    for (const date of ["03/14/25", "3/14/2025", "VARIOUS"]) {
      expect(dateSold.safeParse(date).success, date).toBe(true);
    }
  });
});

/* The rest of the rule is in ingest1099BAmounts.test.ts, through the tool. */
describe("adjustmentWithWashSale", () => {
  const LOSS = { description: "ACME", dateSold: "03/14/25", proceeds: 900, costBasis: 1100 };

  it("nets the wash sale with another code's amount, once", () => {
    const row = { ...LOSS, adjustmentAmount: -30, washSaleLossDisallowed: 100 };
    const net = { adjustmentCode: "EW", adjustmentAmount: 70 };
    expect(adjustmentWithWashSale({ ...row, adjustmentCode: "E" }, "partI.boxA")).toEqual(net);
    expect(adjustmentWithWashSale({ ...row, ...net }, "partI.boxA")).toEqual(net);
  });
});
