/*
 * A trust's rental income (Form 1041 K-1 box 7) next to Form 8582: it frees no
 * passive loss and holds nothing up (decision passThrough-8). Single, Florida;
 * made-up entities. Every amount was worked by hand before the engine ran, in the
 * comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  makeTrustK1FactKey,
  type K1Box,
} from "../../../../src/facts/index.js";
import { evaluateK1s, limitedPartner, ownRental, row } from "./k1Return.js";

const trust = (boxes: K1Box[]) => [
  row("k1", makeTrustK1FactKey("fern"), {
    form: "1041",
    entityName: "Fern Hollow Trust",
    entityEin: "00-0008205",
    boxes,
  }),
  row("k1", makeK1HoldingFactKey("fern"), { owner: "taxpayer", allInvestmentAtRisk: true }),
];
const RENT = trust([{ box: "7", amount: 4000 }]);
const agi = (run: ReturnType<typeof evaluateK1s>) => run.value("form-1040", "line.11a");
/* Form 8582 lines 6 to 9. */
const partII = (run: ReturnType<typeof evaluateK1s>) =>
  ["6_modified_agi", "7_subtract_line6", "8_multiply_line7", "9_smaller"].map(
    (line) =>
      run.result.forms
        .get("form-8582")
        ?.fields.find(({ fieldId }) =>
          fieldId.startsWith(`form-8582.0.line.${line.split("_")[0]}_`),
        )?.result,
  );

describe("a trust's rental income next to Form 8582", () => {
  it("frees no loss of a limited partner's, which carries", () => {
    // 400,000 + 4,000; the loss of 5,000 is held back whole.
    const run = evaluateK1s([
      ...RENT,
      ...limitedPartner([{ box: "2", amount: -5000 }], { realEstateProfessional: false }),
    ]);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-5000);
    expect(run.value("schedule-e", "1.line.37_total_estate_trust_income")).toBe(4000);
    expect(agi(run)).toBe(404000);
  });

  it("holds nothing up when the return's own rental has net income", () => {
    // 400,000 + 5,000 + 4,000.
    expect(agi(evaluateK1s([...RENT, ...ownRental(-5000)]))).toBe(409000);
  });

  it("counts in line 6", () => {
    // Line 6 134,000, line 7 16,000, line 8 8,000 of the 12,000: 130,000 + 4,000 - 8,000.
    const run = evaluateK1s([...RENT, ...ownRental(12000)], undefined, 130000);
    expect(partII(run)).toMatchObject([134000, 16000, 8000, 8000].map((value) => ({ value })));
    expect(agi(run)).toBe(126000);
  });

  it("a loss in box 7 is still a gap that names the trust", () => {
    const run = evaluateK1s(trust([{ box: "7", amount: -4000 }]));
    expect(run.gapOf("schedule-e", "1.line.41_total_income_or_loss")).toMatch(/Fern Hollow Trust/);
    expect(run.gapOf("form-8582", "0.line.3_combined")).toMatch(/Fern Hollow Trust/);
  });
});
