/*
 * The QBI of a K-1 with business income and a rental loss that the passive limit
 * holds back (qbi/resolveInfo.ts qbiBesideLoss). Single, Florida, wages of 400,000;
 * made-up entities. Every amount is worked by hand in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import { evaluateK1s, shareholder } from "./k1Return.js";

/* Box 1 100,000 of a business the owner works in, box 2 -8,000 held back whole. */
const withQbi = (qualifiedBusinessIncome: number) =>
  evaluateK1s(
    shareholder(
      [
        { box: "1", amount: 100000 },
        { box: "2", amount: -8000 },
        { box: "17", code: "V" },
      ],
      { realEstateProfessional: false, activelyParticipated: false },
      {
        section199A: {
          qualifiedBusinessIncome,
          w2Wages: 100000,
          qualifiedPropertyUbia: 0,
          specifiedService: false,
        },
      },
    ),
  );

describe("a K-1's QBI next to a loss that is held back", () => {
  it.each([
    ["has the loss in it: 92,000 + 8,000", 92000],
    ["leaves the loss out: 100,000", 100000],
  ])("the statement %s", (_, qbi) => {
    // 20% of 100,000; half of the wages is more.
    expect(withQbi(qbi).value("form-1040", "line.13a")).toBe(20000);
  });

  it("is a gap with any other amount", () => {
    expect(withQbi(96000).value("form-1040", "line.13a")).toBeUndefined();
    expect(withQbi(96000).gapOf("form-8995-a", "0.line.2_a")).toMatch(/held-back loss is QBI/);
  });
});
