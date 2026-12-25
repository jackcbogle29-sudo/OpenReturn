/*
 * Each Form 1099-OID as the Form 1099-INT boxes the forms read
 * (incomeForForms.ts), one bond at a time. The lines of a whole return are the
 * scenarios tylee and hopwil.
 */

import { describe, expect, it } from "vitest";
import {
  makeInterestFactKey,
  makeOidFactKey,
  makeTaxableOidKey,
  OID_AS_PRINTED_KEY,
  type OidBoxes,
} from "../../src/facts/index.js";
import {
  incomeForForms,
  OID_KIND_GAP,
  OID_LOSS_GAP,
  OID_PREMIUM_GAP,
  type OidAsInterest,
} from "../../src/incomeForForms.js";
import { boxNotKnown, exchangeRateGap, waitsForExchangeRate } from "../../src/incomeInDollars.js";

const BOND = makeOidFactKey("granite", "bond");
const row = (key: string, value: unknown) => ({ key, value, category: "investment_income" });
const AS_PRINTED = row(OID_AS_PRINTED_KEY, true);
const NOT_AS_PRINTED = row(OID_AS_PRINTED_KEY, false);

function read(boxes: OidBoxes, others = [AS_PRINTED]) {
  const { facts, waitingFor } = incomeForForms([
    row(BOND, { payerName: "Granite Peak Brokerage", ...boxes }),
    ...others,
  ]);
  return { interest: facts[0]!.value as OidAsInterest, waitingFor };
}

describe("the bond's kind and its interest boxes", () => {
  it("does not translate a removed bond or ask what it earned", () => {
    expect(incomeForForms([row(BOND, null)])).toEqual({ facts: [], waitingFor: [] });
  });

  it("box 1: box 2 is taxable with it", () => {
    const { interest } = read({ box1: 1260, box2: 450, box10: 30 });
    expect(interest).toMatchObject({ box1: 1710, box3: 0, box8: 0, box11: 30 });
    expect(interest.box12).toBeUndefined();
    expect(interest.oid).toMatchObject({ listed: 1710, adjustment: 0, statedInterest: 450 });
  });

  it("box 8: box 2 is Treasury interest with it", () => {
    const { interest } = read({ box8: 2914.5, box2: 1187.5, box10: 903.25 });
    expect(interest).toMatchObject({ box1: 0, box3: 4102, box8: 0, box12: 903.25 });
    expect(interest.box11).toBeUndefined();
  });

  it("box 11: both are tax-exempt, each net of its premium, and nothing is asked", () => {
    const { interest, waitingFor } = read({ box11: 812.4, box6: 62.4, box2: 100, box10: 40 }, []);
    expect(interest).toMatchObject({ box1: 0, box3: 0, box8: 810 });
    expect(interest.oid).toMatchObject({ listed: 0, adjustment: 0 });
    expect(waitingFor).toEqual([]);
  });

  it("a tax-exempt bond's premium above box 2 leaves the OID whole", () => {
    expect(read({ box11: 500, box2: 100, box10: 140 }).interest.box8).toBe(500);
  });

  it("the other boxes move to their Form 1099-INT numbers", () => {
    const { interest } = read({
      box1: 640.15,
      box3: 118.2,
      box4: 35,
      box5: 40,
      box12: "CA",
      box13: "123-4567-8",
      box14: 12,
    });
    // Box 3 is the withdrawal penalty here, Treasury interest on Form 1099-INT.
    expect(interest).toMatchObject({ box2: 118.2, box3: 0, box4: 35, box10: 40, box17: 12 });
    expect(interest).toMatchObject({ box15: "CA", box16: "123-4567-8" });
    expect(interest.oid.listed).toBe(680.15);
  });

  it("a printed 0 in another OID box does not change the kind", () => {
    expect(read({ box1: 0, box8: 90 }).interest.box3).toBe(90);
  });

  it("no OID box, or amounts in two, is a gap that knows no interest box", () => {
    for (const boxes of [{ box2: 50 }, { box1: 10, box8: 20 }, { box1: 0, box8: 0 }]) {
      const { interest } = read({ ...boxes, box4: 35 });
      expect(exchangeRateGap(interest)).toBe(OID_KIND_GAP);
      expect(["box1", "box3", "box8"].every((box) => boxNotKnown(interest, box))).toBe(true);
      expect(interest.box4).toBe(35);
    }
  });
});

describe("the OID to report", () => {
  it("is less the acquisition premium of box 6, which is the adjustment", () => {
    const { interest } = read({ box1: 1260, box2: 450, box6: 84 });
    expect(interest.box1).toBe(1626);
    expect(interest.oid).toMatchObject({ listed: 1710, adjustment: 84 });
  });

  it("box 6 above the OID is a gap", () => {
    expect(exchangeRateGap(read({ box1: 50, box6: 84 }).interest)).toBe(OID_PREMIUM_GAP);
    expect(exchangeRateGap(read({ box11: 50, box6: 84 }).interest)).toBe(OID_PREMIUM_GAP);
  });

  it("waits for the answer about the printed OID, with every other box known", () => {
    const { interest, waitingFor } = read({ box8: 1480, box4: 20 }, []);
    expect(waitingFor).toEqual([OID_AS_PRINTED_KEY]);
    expect(waitsForExchangeRate(interest)).toBe(true);
    expect(boxNotKnown(interest, "box3")).toBe(true);
    expect(boxNotKnown(interest, "box8")).toBe(false);
    expect(interest).toMatchObject({ box1: 0, box8: 0, box4: 20 });
    expect(interest.oid.listed).toBe(1480);
  });

  it("does not ask when the form prints no OID", () => {
    const { interest, waitingFor } = read({ box1: 0, box2: 75 }, []);
    expect(waitingFor).toEqual([]);
    expect(interest.box1).toBe(75);
  });

  const answered = (answer: unknown) => row(makeTaxableOidKey(BOND), answer);
  const figure = (oid: number, forPrinted = 1480) => answered({ oid, printedOid: forPrinted });

  it("printed wrong: waits for the bond's own figure, then takes it with no box 6", () => {
    expect(read({ box8: 1480 }, [NOT_AS_PRINTED]).waitingFor).toEqual([makeTaxableOidKey(BOND)]);
    const less = read({ box8: 1480, box6: 10 }, [NOT_AS_PRINTED, figure(1105.6)]).interest;
    expect(less.box3).toBe(1105.6);
    expect(less.oid.adjustment).toBeCloseTo(374.4, 5);
    const more = read({ box8: 1480 }, [NOT_AS_PRINTED, figure(1600)]).interest;
    expect(more.box3).toBe(1600);
    expect(more.oid).toMatchObject({ listed: 1480, adjustment: -120 });
  });

  it("another bond printed wrong: this one's answer is as printed, on a corrected form too", () => {
    const asPrinted = [NOT_AS_PRINTED, answered("as_printed")];
    expect(read({ box1: 312, box6: 12 }, asPrinted)).toMatchObject({
      interest: { box1: 300, oid: { listed: 312, adjustment: 12 } },
      waitingFor: [],
    });
    const corrected = read({ box1: 5312, box6: 12 }, asPrinted).interest;
    expect(corrected).toMatchObject({ box1: 5300, oid: { listed: 5312, adjustment: 12 } });
  });

  it("a figure is asked for again when the form prints another OID", () => {
    for (const forReturn of [[NOT_AS_PRINTED], [AS_PRINTED], []]) {
      const { interest, waitingFor } = read({ box8: 1600 }, [...forReturn, figure(1105.6)]);
      expect(waitingFor).toEqual([makeTaxableOidKey(BOND)]);
      expect(waitsForExchangeRate(interest)).toBe(true);
    }
    expect(read({ box8: 0, box2: 5 }, [figure(1105.6)])).toMatchObject({
      interest: { box3: 5 },
      waitingFor: [],
    });
  });

  it("a figure counts whatever the answer for the return is", () => {
    for (const forReturn of [[AS_PRINTED], [NOT_AS_PRINTED], []]) {
      const { interest, waitingFor } = read({ box8: 1480 }, [...forReturn, figure(1105.6)]);
      expect(waitingFor).toEqual([]);
      expect(interest.box3).toBe(1105.6);
    }
  });

  it("an answer that is no figure keeps waiting", () => {
    for (const answer of [1105.6, "1105.60", { oid: "1105.60", printedOid: 1480 }, { oid: 5 }]) {
      const { waitingFor } = read({ box8: 1480 }, [AS_PRINTED, answered(answer)]);
      expect(waitingFor).toEqual([makeTaxableOidKey(BOND)]);
    }
  });

  it("two bonds ask the one question once", () => {
    const bonds = ["one", "two"].map((id) =>
      row(makeOidFactKey("granite", id), { payerName: "Granite Peak Brokerage", box1: 10 }),
    );
    expect(incomeForForms(bonds).waitingFor).toEqual([OID_AS_PRINTED_KEY]);
  });
});

describe("a deflation adjustment (a negative box 8)", () => {
  const onForm1099Int = (box3: number) => [
    AS_PRINTED,
    row(makeInterestFactKey("granite"), { payerName: "Granite Peak Brokerage", box3 }),
  ];

  it("reduces the bond's interest, and Schedule B lists the interest alone", () => {
    const { interest } = read({ box8: -38.2, box2: 140 });
    expect(interest.box3).toBeCloseTo(101.8, 5);
    expect(interest.oid).toMatchObject({ listed: 140, adjustment: 38.2 });
  });

  it("above the bond's interest is a gap", () => {
    expect(exchangeRateGap(read({ box8: -138.2, box2: 40 }).interest)).toBe(OID_LOSS_GAP);
    expect(exchangeRateGap(read({ box8: -38.2 }).interest)).toBe(OID_LOSS_GAP);
  });

  it("with no box 2, reduces the interest on the account's Form 1099-INT", () => {
    expect(read({ box8: -38.2 }, onForm1099Int(140)).interest.box3).toBe(-38.2);
    expect(exchangeRateGap(read({ box8: -38.2 }, onForm1099Int(20)).interest)).toBe(OID_LOSS_GAP);
  });

  it("also reduces the bond's market discount", () => {
    expect(exchangeRateGap(read({ box8: -50, box5: 60 }).interest)).toBeUndefined();
    expect(exchangeRateGap(read({ box8: -50, box5: 40 }).interest)).toBe(OID_LOSS_GAP);
  });

  it("two bonds share the account's Form 1099-INT: their deflation counts together", () => {
    const second = row(makeOidFactKey("granite", "second"), {
      payerName: "Granite Peak Brokerage",
      box8: -40.1,
    });
    // Another bond's positive OID takes none of it.
    const third = row(makeOidFactKey("granite", "third"), {
      payerName: "Granite Peak Brokerage",
      box8: 500,
    });
    const gapWith = (box3: number) =>
      exchangeRateGap(read({ box8: -40.2 }, [...onForm1099Int(box3), second, third]).interest);
    expect(gapWith(50)).toBe(OID_LOSS_GAP);
    expect(gapWith(80.3)).toBeUndefined();
  });
});

it("facts read before are read the same again", () => {
  const facts = [
    row(BOND, { payerName: "Granite Peak Brokerage", box1: 1260, box6: 84 }),
    AS_PRINTED,
  ];
  const once = incomeForForms(facts).facts;
  expect(incomeForForms(once).facts).toEqual(once);
});
