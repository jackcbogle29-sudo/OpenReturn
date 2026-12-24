/*
 * An interest in a partnership or an S corporation sold this year: the sale is a
 * Form 8949 row of its own, and the K-1's holding names it. Single, Florida,
 * wages of 400,000; made-up entities. Every amount was worked by hand before the
 * engine ran, in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  correctBasisKeyOf,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  NET_INVESTMENT_INCOME_KEYS,
  type K1HoldingFactValue,
  type TradeFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import {
  evaluateK1s,
  limitedPartner,
  LP_HOLDING_KEY,
  row,
  S_HOLDING_KEY,
  shareholder,
} from "./k1Return.js";

const harness = scenarioHarness(base);
const SALE_KEY = makeTradeFactKey("private", "interest");
const SALE_DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("interest"), "partII.boxF"),
];

/* The sale of an interest held more than a year. */
const sale = (proceeds: number, costBasis: number, more: Partial<TradeFactValue> = {}) =>
  row("investment_income", SALE_KEY, {
    tradeId: "interest",
    description: "Interest in the business",
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds,
    costBasis,
    noShareCount: true,
    ...more,
  });
const sold = (gain: number): K1HoldingFactValue => ({
  disposedOfEntirely: true,
  gainOnDisposition: gain,
  dispositionSaleKeys: [SALE_KEY],
});

type Run = ReturnType<typeof evaluateK1s>;
const evaluate = (...facts: TaxFactRow[][]) => evaluateK1s(facts.flat(), SALE_DECISIONS);
const agi = (run: Run) => run.value("form-1040", "line.11a");
const form8960 = (run: Run, line: string) => run.value("form-8960", `0.line.${line}`);

describe("Form 8960 line 5c, the sale of a business the owner worked in", () => {
  const ADJUSTMENT = NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment;

  /* Box 1 50,000, basis 50,000 + 50,000 = 100,000, sold for 600,000: a gain of 500,000. */
  const corporation = (holding: K1HoldingFactValue = {}) => [
    ...shareholder(
      [{ box: "1", amount: 50000 }],
      { ...sold(500000), disposedToSpouse: false, stockBasisAtStart: 50000, ...holding },
      { finalK1: true, sharesAtEnd: 0 },
    ),
    sale(600000, 100000),
  ];
  const stated = (amount: number) => [row("investment_income", ADJUSTMENT, amount)];

  it("waits for the adjustment, and the rest of the return does not", () => {
    const run = evaluate(corporation());
    // 400,000 + 50,000 + 500,000.
    expect(agi(run)).toBe(950000);
    expect(run.pending.pendingFacts).toContain(ADJUSTMENT);
    expect(form8960(run, "5a")).toBe(500000);
    for (const line of ["5c", "5d", "8", "12", "17"]) expect(form8960(run, line)).toBeUndefined();
  });

  it("takes the stated part of the gain out of net investment income", () => {
    // Nothing but business property: the whole gain comes out.
    const business = evaluate(corporation(), stated(-500000));
    expect(form8960(business, "5d")).toBe(0);
    expect(form8960(business, "17")).toBe(0);
    // 60,000 of the gain is for the corporation's investments: 3.8% of it.
    const mixed = evaluate(corporation(), stated(-440000));
    expect(form8960(mixed, "8")).toBe(60000);
    expect(form8960(mixed, "17")).toBe(2280);
    expect(mixed.pending.pendingFacts).not.toContain(ADJUSTMENT);
  });

  it("is asked of a partner who worked in the business, and of nobody whose gain counts in full", () => {
    // Basis 50,000 + 50,000, sold for 600,000.
    const partner = (holding: K1HoldingFactValue) =>
      evaluate(
        limitedPartner(
          [{ box: "1", amount: 50000 }],
          { ...sold(500000), ...holding },
          {
            finalK1: true,
            partnerType: "general",
          },
        ),
        [sale(600000, 100000)],
      );
    expect(partner({ materiallyParticipated: true }).pending.pendingFacts).toContain(ADJUSTMENT);
    // Sold by an investor, 50,000 + 500,000; by a trader, whose business income counts too.
    const investor = partner({ materiallyParticipated: false });
    expect(investor.pending.pendingFacts).not.toContain(ADJUSTMENT);
    expect(form8960(investor, "8")).toBe(550000);
    const trader = partner({ materiallyParticipated: true, tradesFinancialInstruments: true });
    expect(trader.pending.pendingFacts).not.toContain(ADJUSTMENT);
    expect(form8960(trader, "8")).toBe(550000);
  });
});

describe("the basis of the sale and the K-1's own", () => {
  /*
   * All units of a publicly traded partnership, sold through a broker: 21,500 of
   * basis at the start, box 1 -1,500, so 20,000 at the sale; 6,000 of passive
   * loss carried in. The Form 1099-B shows what the units cost, 45,000.
   */
  const units = (gain: number, trade: Partial<TradeFactValue> = {}, more: TaxFactRow[] = []) =>
    evaluate(
      limitedPartner(
        [{ box: "1", amount: -1500 }],
        {
          ...sold(gain),
          partnershipBasisAtStart: 21500,
          carriedLosses: { passive: 6000, passiveByItem: { ordinaryBusinessLoss: 6000 } },
        },
        { publiclyTraded: true, finalK1: true },
      ),
      [sale(34000, 45000, trade), ...more],
    );

  it("waits for the owner while the broker's basis is what the units cost", () => {
    const run = units(-11000);
    expect(run.pending.pendingFacts).toContain(LP_HOLDING_KEY);
    expect(agi(run)).toBeUndefined();
  });

  it("goes on with the corrected basis on Form 8949", () => {
    // Code B, 45,000 - 20,000: a gain of 14,000. 400,000 - 1,500 - 6,000 + 14,000.
    const onTheForm = units(14000, { adjustmentCode: "B", adjustmentAmount: 25000 });
    const stated = units(14000, {}, [row("capital_gains", correctBasisKeyOf(SALE_KEY), 20000)]);
    for (const run of [onTheForm, stated]) {
      expect(run.pending.pendingFacts).not.toContain(LP_HOLDING_KEY);
      expect(agi(run)).toBe(406500);
    }
  });

  it("asks a shareholder too", () => {
    // Stock basis 20,000 + 30,000 of box 1.
    const run = (basis: number) =>
      evaluate(
        shareholder(
          [{ box: "1", amount: 30000 }],
          {
            ...sold(10000),
            disposedToSpouse: false,
            materiallyParticipated: false,
            netIncomeSource: "none",
          },
          { finalK1: true, sharesAtEnd: 0 },
        ),
        [sale(basis + 10000, basis)],
      );
    expect(agi(run(50000))).toBe(440000);
    expect(run(20000).pending.pendingFacts).toContain(S_HOLDING_KEY);
  });

  it("asks a shareholder who sold a part of the stock", () => {
    /*
     * 40 of 100 shares sold on June 30, day 181: 40 x 181 of the 100 x 181 + 60 x 184
     * share days, 24.846%, so 9,069 of box 1's 36,500. The shares' basis: 40,000 +
     * 9,069 - 8,000 of distributions = 41,069 (the first Form 7203, line 15).
     */
    const run = (basis: number) =>
      evaluate(
        shareholder(
          [
            { box: "1", amount: 36500 },
            { box: "16", code: "D", amount: 20000 },
          ],
          {
            stockBasisAtStart: 100000,
            partialDisposal: { date: "2025-06-30", basisAtStart: 40000, distributions: 8000 },
            gainOnDisposition: 60000 - basis,
            dispositionSaleKeys: [SALE_KEY],
          },
          { sharesAtEnd: 60 },
        ),
        [sale(60000, basis, { dateSold: "06/30/2025" })],
      );
    // 400,000 + 36,500 + 18,931.
    expect(agi(run(41069))).toBe(455431);
    expect(run(41069).value("form-7203", "0.line.15_stock_basis_end")).toBe(41069);
    // What the shares cost is no basis at the sale.
    const cost = run(90000);
    expect(cost.pending.pendingFacts).toContain(S_HOLDING_KEY);
    expect(agi(cost)).toBeUndefined();
  });
});

describe("a sale that is paid for over time", () => {
  /* Basis 50,000 + 50,000; 600,000 for the interest, of which 100,000 is paid this year. */
  const partner = (holding: K1HoldingFactValue, ...more: TaxFactRow[]) =>
    evaluate(
      limitedPartner(
        [{ box: "1", amount: 50000 }],
        { disposedOfEntirely: true, ...holding },
        { finalK1: true },
      ),
      more,
    );
  const LINE_41 = "1.line.41_total_income_or_loss";

  it("is a named gap, with the gain on file or not, and asks for nothing", () => {
    for (const run of [
      partner({ paidOverTime: true }),
      partner({ paidOverTime: true, ...sold(500000) }, sale(600000, 100000)),
    ]) {
      expect(run.gapOf("schedule-e", LINE_41)).toMatch(/payments that go on after 2025/);
      expect(agi(run)).toBeUndefined();
      expect(run.pending.pendingFacts).not.toContain(LP_HOLDING_KEY);
    }
  });

  it("changes nothing for a loss, or when all of the price came this year", () => {
    // 400,000 + 50,000 - 20,000, more than the 3,000 of capital loss a year: 447,000.
    const loss = partner({ paidOverTime: true, ...sold(-20000) }, sale(80000, 100000));
    expect(agi(loss)).toBe(447000);
    const paid = partner({ paidOverTime: false, ...sold(500000) }, sale(600000, 100000));
    expect(agi(paid)).toBe(950000);
  });
});

describe("a partnership that closed and paid out in money", () => {
  /* Basis 27,900 at the start, 100 of interest and 2,000 of gain: 30,000 before the payout. */
  const closed = (paid: number, holding: K1HoldingFactValue = {}, box1 = 0) =>
    evaluateK1s(
      limitedPartner(
        [
          { box: "1", amount: box1 },
          { box: "5", amount: 100 },
          { box: "9a", amount: 2000 },
          { box: "19", code: "A", amount: paid },
        ],
        { disposedOfEntirely: false, partnershipBasisAtStart: 27900, ...holding },
        { finalK1: true },
      ),
    );
  const LINE_41 = "1.line.41_total_income_or_loss";

  it("leaves nothing to report when the money is the basis", () => {
    // 400,000 + 100 + 2,000.
    expect(agi(closed(30000))).toBe(402100);
  });

  it("names the loss or the gain that is left, and still sends the interest", () => {
    const loss = closed(25000);
    expect(loss.gapOf("schedule-e", LINE_41)).toMatch(/\$5000 of your basis is left/);
    expect(loss.value("form-1040", "line.2b")).toBe(100);
    expect(closed(31000).gapOf("schedule-e", LINE_41)).toMatch(/\$1000 above basis is a gain/);
  });

  it("takes a dollar or two of rounding, either way", () => {
    // Paid 5 more than the basis of 30,000; 11 is a gain.
    expect(agi(closed(30005))).toBe(402100);
    expect(agi(closed(29995))).toBe(402100);
    expect(closed(30011).gapOf("schedule-e", LINE_41)).toMatch(/\$11 above basis is a gain/);
  });

  it("counts the share of the debts that ends with it as money", () => {
    // 5,000 of debts in the basis of 35,000: 30,000 in money leaves nothing, whichever end item K1 prints.
    for (const end of [5000, 0]) {
      const run = evaluateK1s(
        limitedPartner(
          [{ box: "19", code: "A", amount: 30000 }],
          { disposedOfEntirely: false, partnershipBasisAtStart: 35000 },
          {
            finalK1: true,
            liabilitiesAtStart: { recourse: 5000 },
            liabilitiesAtEnd: { recourse: end },
          },
        ),
      );
      expect(agi(run)).toBe(400000);
    }
  });

  it("takes the last year's loss of a business the owner worked in", () => {
    // Basis 32,000 with the year's income: 27,000 paid, and box 1 -5,000 takes the rest.
    const works = { materiallyParticipated: true, partnershipBasisAtStart: 29900 };
    expect(agi(closed(27000, works, -5000))).toBe(397100);
    // One dollar more than the rounding allows is above the basis, and next year has no partnership to carry it to.
    expect(closed(27011, works, -5000).gapOf("schedule-e", LINE_41)).toMatch(
      /loss above the partner's basis in the year/,
    );
    const unknown = closed(27000, { ...works, materiallyParticipated: undefined }, -5000);
    expect(unknown.pending.pendingFacts).toContain(LP_HOLDING_KEY);
    expect(unknown.gapOf("schedule-e", LINE_41)).toBeUndefined();
  });

  it("asks for the basis, and stops with a passive loss", () => {
    const open = closed(30000, { partnershipBasisAtStart: undefined });
    expect(open.pending.pendingFacts).toContain(LP_HOLDING_KEY);
    expect(open.gapOf("schedule-e", LINE_41)).toBeUndefined();
    expect(closed(29000, {}, -1000).gapOf("schedule-e", LINE_41)).toMatch(/a final K-1 with no/);
    /* The year's income covers the payout, or nothing was paid: the basis still decides the loss that is left. */
    for (const paid of [1000, 0]) {
      const unknown = closed(paid, { partnershipBasisAtStart: undefined });
      expect(unknown.pending.pendingFacts).toContain(LP_HOLDING_KEY);
      expect(unknown.gapOf("schedule-e", LINE_41)).toBeUndefined();
    }
    expect(closed(0).gapOf("schedule-e", LINE_41)).toMatch(/\$30000 of your basis is left/);
  });
});
