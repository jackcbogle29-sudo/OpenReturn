/* Source: irs-6251-inst-2025::sec::who-must-file::b01 (Who Must File; the engine sees only the ISO spread). */

import { describe, expect, it } from "vitest";
import {
  AMT_KEYS,
  makeInterestFactKey,
  makeOidFactKey,
  type OidBoxes,
} from "../../../../src/facts/index.js";
import { resolve6251Info } from "../../../../src/federal/6251/resolveInfo.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";

const spread = (value: number) => ({
  key: AMT_KEYS.isoExerciseSpread,
  category: "other",
  value,
});
const mustFile6251 = (decision: boolean) => ({
  decisionKey: "decisions.scope.must_file_6251",
  decision,
});

const files = (
  facts: ReturnType<typeof spread>[],
  decisions: ReturnType<typeof mustFile6251>[] = [],
) => resolve6251Info(makeResolverInputs({ facts, decisions })).mustFile?.["form-6251"]?.value;

describe("resolve6251Info", () => {
  it("files when the ISO spread is above 0", () => {
    expect(files([spread(275000)])).toBe(true);
  });

  it("does not file when the ISO spread is 0", () => {
    expect(files([spread(0)])).toBe(false);
  });

  it("does not file with no ISO spread on record", () => {
    expect(files([])).toBe(false);
  });

  it("follows an explicit false decision over a spread above 0", () => {
    expect(files([spread(275000)], [mustFile6251(false)])).toBe(false);
  });

  it("follows an explicit true decision with no spread", () => {
    expect(files([], [mustFile6251(true)])).toBe(true);
  });

  it("does not wait for a spread when the form files for another reason", () => {
    const inputs = makeResolverInputs({ facts: [], decisions: [mustFile6251(true)] });
    expect(resolve6251Info(inputs).missingInputs?.["form-6251"]).toEqual([]);
  });

  it("still waits for the Form 3921 of a stated spread above the limit", () => {
    const inputs = makeResolverInputs({ facts: [spread(275000)], decisions: [] });
    expect(resolve6251Info(inputs).missingInputs?.["form-6251"]).toEqual([AMT_KEYS.isoForm3921]);
  });
});

describe("line 2g: tax-exempt OID that may be a private activity bond's", () => {
  const investment = (key: string, value: unknown) => ({
    key,
    category: "investment_income",
    value,
  });
  const oid = (boxes: OidBoxes, bond = "muni") =>
    investment(makeOidFactKey("granite", bond), { payerName: "Granite Peak", ...boxes });
  const box9 = investment(makeInterestFactKey("granite"), { payerName: "Granite Peak", box9: 200 });
  const answer = (value: number | null) => ({
    key: AMT_KEYS.privateActivityBondOid,
    category: "other",
    value,
  });
  const info = (facts: ReturnType<typeof investment>[]) =>
    resolve6251Info(makeResolverInputs({ facts, decisions: [mustFile6251(true)] }));
  const asks = (facts: ReturnType<typeof investment>[]) =>
    info(facts).missingInputs?.["form-6251"]?.includes(AMT_KEYS.privateActivityBondOid);

  it("box 11 with no box 2 asks, and the line waits", () => {
    expect(asks([oid({ box11: 500 })])).toBe(true);
    expect(info([oid({ box11: 500 })]).privateActivityBondInterest).toBe("waits");
  });

  it("adds the answer to Form 1099-INT box 9; 0 is an answer", () => {
    expect(info([oid({ box11: 500 }), box9, answer(300)]).privateActivityBondInterest).toBe(500);
    expect(asks([oid({ box11: 500 }), answer(0)])).toBe(false);
  });

  it("asks again for an answer above the tax-exempt OID, to the dollar", () => {
    const form = oid({ box11: 612.4, box6: 12.8 });
    expect(asks([form, answer(5000)])).toBe(true);
    expect(info([form, answer(5000)]).privateActivityBondInterest).toBe("waits");
    expect(info([form, answer(600)]).privateActivityBondInterest).toBe(600);
  });

  it("takes an answer that counts a bond with a box 2 as well", () => {
    // Two "AMT bonds": 500 and 400 of OID, and 300 of stated interest on the second.
    const forms = [oid({ box11: 500 }), oid({ box11: 400, box2: 300 }, "coupon")];
    expect(info([...forms, answer(900)]).privateActivityBondInterest).toBe(900);
    expect(asks([...forms, answer(900)])).toBe(false);
    expect(asks([...forms, answer(1201)])).toBe(true);
    expect(info([forms[1], answer(400)]).privateActivityBondInterest).toBe(400);
    expect(info([forms[1]]).privateActivityBondInterest).toBe(0);
    // Taken back when the first bond went: the answer counted the second one.
    expect(info([forms[1], answer(null)]).privateActivityBondInterest).toBe("waits");
    expect(info([forms[1], answer(701)]).privateActivityBondInterest).toBe("waits");
    // With no such form left there is nothing to ask.
    expect(info([box9, answer(900)]).privateActivityBondInterest).toBe(200);
  });

  it("does not ask beside a box 2 (that bond's interest is on Form 1099-INT), nor for a taxable bond", () => {
    expect(asks([oid({ box11: 500, box2: 60 })])).toBe(false);
    expect(asks([oid({ box1: 500 })])).toBe(false);
  });
});
