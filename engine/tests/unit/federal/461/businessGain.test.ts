/*
 * What of a K-1 is a business gain on Form 461 line 3 (businessGain.ts): "Gains from
 * the sales or exchanges of capital assets should not exceed the lesser of capital
 * gain net income limited to only gains and losses attributable to a trade or
 * business, or capital gain net income" (irs-461-inst-2025::sec::line-3::b01). The
 * threshold of a single filer is $313,000.
 */

import { describe, expect, it } from "vitest";
import {
  BUSINESS_LOSS_LIMIT_KEYS,
  makeForm8949BoxDecisionKey,
  makeK1RentalTradeOrBusinessKey,
  makeTradeFactKey,
  type K1Box,
} from "../../../../src/facts/index.js";
import { fundFact, fundReturn, TRADES, type FundCase } from "../passThrough/fundReturn.js";

const LINE_10 = "form-461.0.line.10_nonbusiness_income_gain";
const LINE_14 = "form-461.0.line.14_net_business_income_loss";
const EXCESS = "schedule-1.0.line.8p";
const AGI = "form-1040.line.11a";

const WORKS = { tradesFinancialInstruments: false, materiallyParticipated: true };
const earlierLosses = (amount: number) =>
  fundFact(
    "business_property_sale",
    "business_property_sale.nonrecaptured_section_1231_losses",
    amount,
  );
/* An S corporation the filer works in, with a $500,000 loss that its stock basis covers. */
const sCorporation = (more: K1Box[], given: Omit<FundCase, "boxes"> = {}) =>
  fundReturn({
    sCorporation: true,
    boxes: [{ box: "1", amount: -500000 }, ...more],
    holding: { ...WORKS, stockBasisAtStart: 900000 },
    wages: 400000,
    facts: [earlierLosses(0)],
    ...given,
  });

describe("a fund that trades", () => {
  it("has business gains: a loss that they bring under the threshold is allowed in full", () => {
    const result = fundReturn({
      boxes: [
        { box: "1", amount: -400000 },
        { box: "5", amount: 3000 },
        { box: "8", amount: 120000 },
      ],
      holding: { ...TRADES, partnershipBasisAtStart: 1000000 },
    });
    expect(result.value(LINE_14)).toBe(-280000);
    expect(result.value(EXCESS)).toBeUndefined();
    // 450,000 + 3,000 + 120,000 - 400,000
    expect(result.value(AGI)).toBe(173000);
  });

  it("counts them net, section 1256 gains too, and no more than the return's net gain", () => {
    const result = fundReturn({
      boxes: [
        { box: "1", amount: -450000 },
        { box: "8", amount: -30000 },
        { box: "11", code: "C", amount: 100000 },
      ],
      holding: { ...TRADES, partnershipBasisAtStart: 1000000 },
    });
    expect(result.value(LINE_14)).toBe(-380000);
    expect(result.value(EXCESS)).toBe(67000);
  });
});

describe("a section 1231 gain on a K-1", () => {
  it("is the business's gain", () => {
    const result = sCorporation([{ box: "9", amount: 50000 }]);
    expect(result.value(LINE_14)).toBe(-450000);
    expect(result.value(EXCESS)).toBe(137000);
    // 400,000 - 500,000 + 50,000 + 137,000
    expect(result.value(AGI)).toBe(87000);
  });

  it("counts once when Form 4797 line 8 makes a part of it ordinary", () => {
    const result = sCorporation([{ box: "9", amount: 50000 }], { facts: [earlierLosses(20000)] });
    expect(result.value("schedule-1.0.line.4")).toBe(20000);
    expect(result.value(LINE_14)).toBe(-450000);
    expect(result.value(AGI)).toBe(87000);
  });

  /* 30,000 of it is on Schedule D, next to a 60,000 gain on stocks: 90,000 - 60,000, and 20,000 on line 4. */
  it("is no more than its part on Schedule D, next to a gain on investments", () => {
    const boxes = [
      { box: "8a", amount: 60000 },
      { box: "9", amount: 50000 },
    ];
    const result = sCorporation(boxes, { facts: [earlierLosses(20000)] });
    expect(result.value(LINE_10)).toBe(60000);
    expect(result.value(LINE_14)).toBe(-450000);
  });

  it("is only the part on Schedule D, next to the filer's own stock gain", () => {
    /*
     * 20,000 of the 50,000 is ordinary, so 30,000 is a business's capital gain. Of the
     * 45,000 on Schedule D the 15,000 of stock is no business's: -500,000 + 20,000 + 30,000.
     */
    const result = sCorporation([{ box: "9", amount: 50000 }], {
      facts: [
        earlierLosses(20000),
        fundFact("investment_income", makeTradeFactKey("apex", "abc"), {
          tradeId: "abc",
          description: "ABC CO",
          quantity: 100,
          dateAcquired: "05/01/2018",
          dateSold: "11/14/2025",
          proceeds: 25000,
          costBasis: 10000,
        }),
      ],
      decisions: {
        "decisions.scope.has_reportable_sales": true,
        [makeForm8949BoxDecisionKey("abc")]: "partII.boxD",
      },
    });
    expect(result.value(LINE_14)).toBe(-450000);
    expect(result.value(EXCESS)).toBe(137000);
    // 400,000 - 500,000 + 50,000 + 15,000 + 137,000
    expect(result.value(AGI)).toBe(102000);
  });

  it("of a rental waits for whether the rental is a business", () => {
    const boxes: K1Box[] = [
      { box: "2", amount: 1000 },
      { box: "9", amount: 50000, kind: "rental_real_estate" },
    ];
    const holding = {
      ...WORKS,
      stockBasisAtStart: 900000,
      realEstateProfessional: false,
      activelyParticipated: true,
      netIncomeSource: "none" as const,
    };
    const key = makeK1RentalTradeOrBusinessKey("fund");
    const facts = (answer: boolean) => [earlierLosses(0), fundFact("other", key, answer)];
    expect(sCorporation(boxes, { holding }).missing("form-461")).toContain(key);
    expect(sCorporation(boxes, { holding, facts: facts(true) }).value(LINE_14)).toBe(-449000);
    expect(sCorporation(boxes, { holding, facts: facts(false) }).value(LINE_14)).toBe(-500000);
  });
});

describe("any other capital gain on a K-1", () => {
  const gain: K1Box[] = [{ box: "7", amount: 50000 }];

  it("is no business gain without the taxpayer's answer", () => {
    const result = sCorporation(gain);
    expect(result.value(LINE_10)).toBe(50000);
    expect(result.value(EXCESS)).toBe(187000);
  });

  it("is one by the answer, which wins over the K-1s too", () => {
    const stated = (amount: number) =>
      fundFact("other", BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain, amount);
    expect(sCorporation(gain, { facts: [stated(50000)] }).value(EXCESS)).toBe(137000);
    const section1231: K1Box[] = [{ box: "9", amount: 50000 }];
    const facts = [earlierLosses(0), stated(0)];
    expect(sCorporation(section1231, { facts }).value(EXCESS)).toBe(187000);
  });
});
