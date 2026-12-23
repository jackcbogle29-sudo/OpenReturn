import { describe, expect, it } from "vitest";
import {
  columnsFG,
  TradeInputSchema,
  uniqueTradeId,
} from "../../../../src/mastra/tools/ingest/ingestTrades.js";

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
  it("refuses a sale date as YYYY-MM-DD, which the engine cannot read", () => {
    const { dateSold } = TradeInputSchema.shape;
    expect(dateSold.safeParse("2025-03-14").error?.issues[0]?.message).toContain("MM/DD/YY");
    for (const date of ["03/14/25", "3/14/2025", "VARIOUS"]) {
      expect(dateSold.safeParse(date).success, date).toBe(true);
    }
  });
});

describe("columnsFG", () => {
  it("refuses a wash sale loss below 0, which would add to the loss", () => {
    const loss = TradeInputSchema.shape.washSaleLossDisallowed;
    expect(loss.safeParse(-400).success).toBe(false);
    expect(loss.safeParse(400).success).toBe(true);
  });

  it("takes a disallowed wash sale loss as code W", () => {
    const code = { adjustmentCode: "W", adjustmentAmount: 120.5 };
    expect(columnsFG({ washSaleLossDisallowed: 120.5 })).toEqual(code);
    expect(columnsFG({ adjustmentCode: "W", washSaleLossDisallowed: 120.5 })).toEqual(code);
    expect(columnsFG({ ...code, washSaleLossDisallowed: 120.5 })).toEqual(code);
    expect(columnsFG({ adjustmentCode: "T", washSaleLossDisallowed: 120.5 })).toEqual({
      adjustmentCode: "TW",
      adjustmentAmount: 120.5,
    });
  });

  it("nets it with another code's amount, once", () => {
    const row = { adjustmentAmount: -30, washSaleLossDisallowed: 100 };
    const net = { adjustmentCode: "EW", adjustmentAmount: 70 };
    expect(columnsFG({ ...row, adjustmentCode: "E" })).toEqual(net);
    expect(columnsFG({ ...net, washSaleLossDisallowed: 100 })).toEqual(net);
  });

  /* With no amount for the other code the engine reports the missing amount (8949/lines.ts). */
  it("does not hide another code's missing amount", () => {
    expect(columnsFG({ adjustmentCode: "E", washSaleLossDisallowed: 100 })).toEqual({
      adjustmentCode: "EW",
      adjustmentAmount: undefined,
    });
  });

  it("leaves a sale with no wash sale as stated", () => {
    expect(columnsFG({})).toEqual({ adjustmentCode: undefined, adjustmentAmount: undefined });
    const stated = { adjustmentCode: "E", adjustmentAmount: -30 };
    expect(columnsFG({ ...stated, washSaleLossDisallowed: 0 })).toEqual(stated);
  });
});
