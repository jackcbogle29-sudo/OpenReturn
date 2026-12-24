import { describe, expect, it } from "vitest";
import type { K1Box } from "../../src/facts";
import type { FactRow, Owner } from "../helpers/k1Answers";
import { k1Fact, settle, type Return } from "../helpers/k1Settle";

/*
 * The questions about a fund, and about a gain of a business. The return does not wait
 * for most of them: each is asked where the answer moves a line, and nowhere else,
 * because it costs the user a turn.
 */

const FUND: K1Box[] = [
  { box: "1", amount: 60000 },
  { box: "5", amount: 8000 },
  { box: "6a", amount: 3000 },
];
const LIMITED = { partnerType: "limited" };
const RENTAL = k1Fact("rental", "1065", [{ box: "2", amount: -50000 }], LIMITED);

/* The K-1s that were asked for this field, each once. */
async function askedFor(field: string, k1s: FactRow[], owner: Owner = {}, on: Return = {}) {
  const { waits, asked } = await settle(k1s, owner, on);
  expect(waits).toEqual([]);
  return asked.filter(({ fields }) => fields.split(" ")[1] === field).map(({ id }) => id);
}

describe("whether a fund trades for its owners' account", () => {
  const askedTrader = (k1s: FactRow[], owner?: Owner) =>
    askedFor("tradesFinancialInstruments", k1s, owner);
  const fund = (boxes = FUND, more: object = {}) =>
    k1Fact("fund", "1065", boxes, { ...LIMITED, ...more });
  const LOSS = [{ box: "1", amount: -60000 }, ...FUND.slice(1)];

  it("asks of a fund with a loss, which a trader's owner may deduct", async () => {
    expect(await askedTrader([fund(LOSS)])).toEqual(["fund"]);
  });

  it("asks of a fund with income only next to a passive loss or investment interest", async () => {
    expect(await askedTrader([fund()])).toEqual([]);
    expect(await askedTrader([fund(), RENTAL])).toEqual(["fund"]);
    const marginInterest: FactRow = {
      key: "investment_interest.expense_paid",
      category: "investment_income",
      value: 30000,
    };
    expect(await askedTrader([fund(), marginInterest])).toEqual(["fund"]);
  });

  it("does not ask of a business: its owner works there, it has no portfolio income, or its units are traded", async () => {
    expect(await askedTrader([fund(LOSS)], { materiallyParticipated: true })).toEqual([]);
    expect(await askedTrader([fund([{ box: "1", amount: -60000 }])])).toEqual([]);
    expect(await askedTrader([fund(LOSS, { publiclyTraded: true })])).toEqual([]);
  });
});

/* The California K-1 has a gain that only the statement names on the lines for other income (ca-565-sched-k1-inst-2025::sec::line-11b-and-line-11c-total-other-income-and-total-other-loss::b01). */
describe("California's amount of the capital gains", () => {
  const textFor = async (form: "1065" | "1120-S", boxes: K1Box[]) => {
    const { waits, asked } = await settle([k1Fact("fund", form, boxes)], {}, { california: true });
    expect(waits).toEqual([]);
    return asked.find(({ fields }) => fields.includes("californiaCapitalGain"))!.question;
  };
  const gain = (box: string, code: string): K1Box => ({
    box,
    code,
    amount: 50000,
    kind: "long_term_gain",
  });

  it("names the gain in box 11, which is on neither line 8 nor line 9", async () => {
    const text = await textFor("1065", [{ box: "9a", amount: 20000 }, gain("11", "ZZ")]);
    expect(text).toContain(
      "column (d) of lines 8 and 9, capital gains, and of line 11a, 11b or 11c, the capital gain in box 11 code ZZ of the federal K-1.",
    );
    expect(await textFor("1065", [gain("20", "ZZ")])).toContain("and of line 20c, ");
    expect(await textFor("1120-S", [gain("10", "ZZ")])).toContain(
      "lines 7 and 8, capital gains, and of line 10a or 10b, the capital gain in box 10 code ZZ",
    );
  });

  it("names no other line for boxes 8 and 9a", async () => {
    expect(await textFor("1065", [{ box: "9a", amount: 20000 }])).toContain(
      "column (d) of lines 8 and 9, capital gains.",
    );
  });

  /* Column (d) is California's own amount: a 0 takes the gain off the California return. */
  it("is the federal amount, not 0, when nothing is different", async () => {
    const nineA = { box: "9a", amount: 20000 };
    expect(await textFor("1065", [nineA])).toContain(
      "nothing is different, the answer is the federal amount.",
    );
    expect(await textFor("1065", [nineA, { box: "5", amount: 900 }])).toContain(
      "nothing is different, column (d) is the federal amount, and the rest is 0.",
    );
  });
});

describe("whether the owner works in a business that has a capital gain alone", () => {
  const askedWork = (k1: FactRow, on?: Return) => askedFor("materiallyParticipated", [k1], {}, on);
  const GAIN = [{ box: "8a", amount: 900000 }];
  const partner = (partnerType: string) =>
    k1Fact("shop", "1065", [{ box: "9a", amount: 900000 }], { partnerType });

  it("asks a shareholder and a general partner: such a gain can be free of the net investment income tax", async () => {
    expect(await askedWork(k1Fact("shop", "1120-S", GAIN))).toEqual(["shop"]);
    expect(await askedWork(partner("general"))).toEqual(["shop"]);
    expect(
      await askedFor("businessCapitalGain", [k1Fact("shop", "1120-S", GAIN)], {
        materiallyParticipated: true,
      }),
    ).toEqual(["shop"]);
  });

  it("does not ask an investor in a fund", async () => {
    expect(await askedWork(partner("limited"))).toEqual([]);
  });
});
