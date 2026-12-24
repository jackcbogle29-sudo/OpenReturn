import { describe, expect, it } from "vitest";
import type { K1Box } from "../../src/facts";
import { k1Fact, settle } from "../helpers/k1Settle";

/*
 * The questions about a fund, and about a gain of a business. The return does not wait
 * for most of them: each is asked where the answer moves a line, and nowhere else,
 * because it costs the user a turn.
 */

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
