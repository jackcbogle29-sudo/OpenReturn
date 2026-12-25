import { RequestContext } from "@mastra/core/request-context";
import {
  AMT_KEYS,
  caCaliforniaAmountKey,
  caScheduleCaAdditionKey,
  makeChildInvestmentIncomeFactKey,
  makeDependentFactKey,
  makeOidFactKey,
  makeTaxableOidKey,
  OID_AS_PRINTED_KEY,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaxFact } from "../../../../src/mastra/db/taxFacts";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { recordTaxFacts } from "../../../../src/mastra/tools/core/taxFacts";
import { ingest1099Int } from "../../../../src/mastra/tools/ingest/ingest1099Forms";
import { ingest1099Oid } from "../../../../src/mastra/tools/ingest/ingest1099Oid";

/* An in-memory tax_facts table: the last row of a key wins. */
const store = new Map<string, TaxFactRow>();
const keep = (fact: TaxFact) =>
  void store.set(fact.key, { ...fact, sourceNote: null, createdAt: "" });

vi.mock("../../../../src/mastra/db/taxFacts", async (original) => ({
  newestFacts: (await original<typeof import("../../../../src/mastra/db/taxFacts")>()).newestFacts,
  recordFact: async (_scope: unknown, fact: TaxFact) => keep(fact),
  recordFacts: async (_scope: unknown, facts: TaxFact[]) => facts.forEach(keep),
  recordPlannedFacts: async (_scope: unknown, plan: () => Promise<{ facts: TaxFact[] }>) => {
    const planned = await plan();
    planned.facts.forEach(keep);
    return planned;
  },
  listFacts: async () => [...store.values()],
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    keys.flatMap((key) => store.get(key) ?? []),
}));

vi.mock("../../../../src/mastra/tools/core/userContext", () => ({
  requireUserContext: async () => ({
    scope: { userId: "u", filingId: "f" },
    userId: "u",
    filingId: "f",
  }),
}));

const context = {
  requestContext: new RequestContext<CadeRequestContext>([
    ["userId", "u"],
    ["userEmail", "u@example.test"],
  ]),
};
const payer = { name: "Granite Peak Brokerage", tin: "00-0000441" };

interface Result {
  factKeys: string[];
  note?: string;
  otherBonds: { factKey: string; description?: string; cusip?: string; oid: number }[];
  askAgain?: string[];
  boxesNotOnChildFact?: string[];
}
type Execute = { execute: (input: unknown, context: unknown) => Promise<Result> };
const run = (tool: unknown, input: object) =>
  (tool as Execute).execute({ year: 2025, payer, accountSlug: "granite", ...input }, context);
const ingest = (...bonds: object[]) => run(ingest1099Oid, { bonds });
/* `corrects`: the fact key of the bond that the first of these replaces. */
const correct = (corrects: string, ...bonds: object[]) => run(ingest1099Oid, { bonds, corrects });

const factOf = (key: string, value: unknown, category = "investment_income"): TaxFact => ({
  id: key,
  userId: "u",
  filingId: "f",
  taxYear: 2025,
  category,
  key,
  value,
});

const NOTE = { description: "Alder Rail 2% 2031", cusip: "00077ALD1", box1: 1260, box2: 450 };
const key = (bond: string) => makeOidFactKey("granite", bond);

beforeEach(() => store.clear());

describe("ingest-1099-oid", () => {
  it("records one fact for each bond, with the payer and the boxes as printed", async () => {
    const tips = { description: "TIPS 0.125% 2032", box8: -38.2 };
    const { factKeys, note } = await ingest({ ...NOTE, box6: 84 }, tips);
    expect(factKeys).toEqual([key("00077ald1"), key("tips-0-125-2032")]);
    expect(note).toBeUndefined();
    expect(store.get(key("00077ald1"))).toMatchObject({
      category: "investment_income",
      value: { payerName: payer.name, payerTin: payer.tin, ...NOTE, box6: 84 },
    });
    expect(store.get(key("tips-0-125-2032"))?.value).toMatchObject({ box8: -38.2 });
  });

  it("keeps two lots of one bond, and the same call read again adds nothing", async () => {
    const lots = [NOTE, { ...NOTE, box1: 300 }];
    const { factKeys } = await ingest(...lots);
    expect(factKeys).toEqual([key("00077ald1"), key("00077ald1-2")]);
    expect((await ingest(...lots)).note).toMatch(/^Already recorded/);
    expect(store.size).toBe(2);
  });

  it("refuses a bond on file with other amounts, and names each one that a correction replaces", async () => {
    const [cd, lot] = [
      { description: "3-YEAR CD 2027", box1: 640.15 },
      { ...NOTE, box1: 300 },
    ];
    await ingest(NOTE, cd);
    const changed = [lot, { ...cd, box1: 700 }];
    await expect(ingest(...changed)).rejects.toThrow(
      /oid\.00077ald1 .*Different: box1\..*oid\.3-year-cd-2027 .*Different: box1\..*corrects: "\S+00077ald1".*anotherForm: 2 and only the entries that are/s,
    );
    expect(store.get(key("00077ald1"))?.value).toMatchObject({ box1: 1260 });
    // A second lot: sent beside the recorded one, in any order.
    expect((await ingest(lot, NOTE)).factKeys).toEqual([key("00077ald1-2"), key("00077ald1")]);
    // Two lots with the same numbers: the call names both, so they are two.
    expect((await ingest(NOTE, lot, NOTE)).factKeys).toHaveLength(3);
    // Another lot alone, as the message says.
    await expect(ingest({ ...NOTE, box1: 20 })).rejects.toThrow(/anotherForm: 4 /);
    const small = { bonds: [{ ...NOTE, box1: 20 }], anotherForm: 4 };
    expect((await run(ingest1099Oid, small)).factKeys).toEqual([key("00077ald1-4")]);
    // One lot of two, alone: read again, or the first one corrected to the same amount.
    await expect(ingest(lot, { description: "Zero 2030", box1: 90 })).rejects.toThrow(
      /00077ald1 .*Different: box1\..*00077ald1-2 .*Different: nothing\./s,
    );
    const { note } = await correct(key("00077ald1"), ...changed);
    expect(note).toMatch(/00077ald1\. Different: box1\./);
    expect(note).toMatch(/Also .*3-year-cd-2027\. Different: box1\./);
  });

  it("a correction names its own bond, not another one that has its new amounts", async () => {
    const zero = { description: "Zero 2030", cusip: "00066ZER3" };
    await ingest(NOTE, { ...zero, box1: 90, box4: 9 });
    const { box1, box2 } = NOTE;
    const corrected = { corrected: true, bonds: [{ ...zero, box1, box2 }] };
    await expect(run(ingest1099Oid, corrected)).rejects.toThrow(/corrects: "\S+\.00066zer3"/);
  });

  it("names the account's other bonds, and one passed again with 0 is taken back", async () => {
    const cd = { description: "3-YEAR CD 2027", box1: 640.15, box2: 5 };
    await ingest(cd);
    keep(factOf(makeTaxableOidKey(key("3-year-cd-2027")), "as_printed"));
    // The same CD in other words, or another one: the call says which.
    const inOtherWords = { ...cd, description: "3 YEAR CD DUE 2027" };
    await expect(ingest(inOtherWords)).rejects.toThrow(/Different: description/);
    const another = { bonds: [inOtherWords], anotherForm: 2 };
    const { note, otherBonds } = await run(ingest1099Oid, another);
    expect(note).toBeUndefined();
    expect(otherBonds).toEqual([
      { factKey: key("3-year-cd-2027"), description: "3-YEAR CD 2027", oid: 640.15 },
    ]);
    await correct(key("3-year-cd-2027"), { description: "3-YEAR CD 2027", box1: 0 });
    expect(store.get(key("3-year-cd-2027"))?.value).toEqual({
      payerName: payer.name,
      payerTin: payer.tin,
      description: "3-YEAR CD 2027",
      box1: 0,
    });
    expect((await ingest(NOTE)).otherBonds.map((bond) => bond.factKey)).toEqual([
      key("3-year-cd-due-2027-2"),
    ]);
  });

  it("names the lot that a corrected form no longer has", async () => {
    await ingest(NOTE, { ...NOTE, box1: 300 });
    const corrected = { ...NOTE, box1: 1560 };
    const { otherBonds } = await correct(key("00077ald1"), corrected);
    expect(otherBonds).toMatchObject([{ factKey: key("00077ald1-2"), cusip: NOTE.cusip }]);
    const gone = { description: NOTE.description, cusip: NOTE.cusip, box1: 0 };
    await correct(key("00077ald1-2"), gone);
    expect(store.get(key("00077ald1-2"))?.value).toMatchObject({ box1: 0 });
    expect((await ingest(corrected)).otherBonds).toEqual([]);
  });

  it("counts a bond once that is read again under another account's slug", async () => {
    const elsewhere = { accountSlug: "granite-peak-brokerage" };
    const [KEY] = (await run(ingest1099Oid, { ...elsewhere, bonds: [NOTE] })).factKeys;
    /* The CUSIP names the bond: its dash and the words of its row can differ. */
    const again = { ...NOTE, cusip: "00077-ALD1", description: "ALDER RAIL 2.000% 01/15/31" };
    expect(await ingest(again)).toMatchObject({
      factKeys: [KEY],
      note: expect.stringMatching(/^Already recorded .*anotherForm: 2/),
    });
    /* Two accounts print two numbers, and another payer is another form: both count. */
    const second = { bonds: [NOTE], accountNumber: "22", anotherForm: 2 };
    expect((await run(ingest1099Oid, second)).factKeys).toEqual([key("00077ald1-2")]);
    const cobalt = { payer: { name: "Cobalt", tin: "00-0000442" }, accountSlug: "cobalt" };
    const { otherBonds } = await run(ingest1099Oid, { ...cobalt, bonds: [NOTE] });
    /* The same bond and amount at both: the user says whether they hold it twice. */
    expect(otherBonds.map((bond) => bond.factKey)).toEqual([KEY, key("00077ald1-2")]);
    const none = { ...NOTE, box1: 0, box2: undefined };
    await correct(key("00077ald1-2"), none);
    expect((await run(ingest1099Oid, { ...cobalt, bonds: [NOTE] })).otherBonds).toMatchObject([
      { factKey: KEY, cusip: NOTE.cusip, oid: 1260 },
    ]);
  });

  it("refuses a form with no bond", async () => {
    await expect(ingest()).rejects.toThrow(/Nothing was recorded/);
  });

  it("refuses a row that is not one bond's form, and records nothing", async () => {
    const totals = { description: "Total", box1: 1260, box8: 2914.5 };
    await expect(ingest(NOTE, totals)).rejects.toThrow(/Total: .*not the statement's totals/);
    await expect(ingest({ description: "Bond", box2: 75 })).rejects.toThrow(/pass 0/);
    await expect(ingest({ ...NOTE, box6: 1300 })).rejects.toThrow(/more than its OID/);
    expect(store.size).toBe(0);
  });

  it("records a deflation adjustment with a box 6: the engine gives the reason it is a gap", async () => {
    await ingest({ description: "TIPS 0.125% 2032", box8: -40, box6: 12 });
    expect(store.get(key("tips-0-125-2032"))?.value).toMatchObject({ box8: -40, box6: 12 });
  });
});

describe("an answer for the whole return given before a bond came in", () => {
  it("asks again for Schedule CA (540NR) line 2b, column E, after new taxable interest", async () => {
    // FTB 2025 Schedule CA (540NR), column E, line 2: the total can include this bond.
    const interest = caCaliforniaAmountKey("2b");
    const dividends = caCaliforniaAmountKey("3b");
    keep(factOf(interest, 500, "state_local_tax"));
    keep(factOf(dividends, 0, "state_local_tax"));
    expect((await ingest(NOTE)).askAgain).toContain(interest);
    expect(store.get(interest)?.value).toBeNull();
    expect(store.get(dividends)?.value).toBe(0);
  });

  it("takes back a California interest total for changes to interest, including a removal", async () => {
    const interest = caCaliforniaAmountKey("2b");
    const state = () => keep(factOf(interest, 500, "state_local_tax"));
    const bond = { ...NOTE, box1: 0, box2: 75 };
    state();
    expect((await ingest(bond)).askAgain).toContain(interest);
    state();
    expect((await ingest(bond)).askAgain).toBeUndefined();
    expect((await correct(key("00077ald1"), { ...bond, box4: 10 })).askAgain).toBeUndefined();
    expect(store.get(interest)?.value).toBe(500);
    expect((await correct(key("00077ald1"), { ...bond, box2: 0 })).askAgain).toContain(interest);
  });

  it("leaves California interest alone for a U.S. Treasury bond", async () => {
    const interest = caCaliforniaAmountKey("2b");
    keep(factOf(interest, 500, "state_local_tax"));
    await ingest({ description: "Treasury", box8: 500, box2: 350 });
    expect(store.get(interest)?.value).toBe(500);
  });

  const CALIFORNIA = caScheduleCaAdditionKey("2b");
  const PRIVATE_ACTIVITY = AMT_KEYS.privateActivityBondOid;
  const NEW_YORK = { description: "Harlow Water zero 2040", box11: 6000 };
  const answers = (): unknown[] =>
    [OID_AS_PRINTED_KEY, CALIFORNIA, PRIVATE_ACTIVITY].map((each) => store.get(each)?.value);

  beforeEach(() => {
    keep(factOf(OID_AS_PRINTED_KEY, true));
    keep(factOf(CALIFORNIA, 0, "state_local_tax"));
    keep(factOf(PRIVATE_ACTIVITY, 0, "other"));
  });

  it("reopens both columns C and E for another state's municipal bond received while a resident", async () => {
    const interest = caCaliforniaAmountKey("2b");
    keep(factOf(interest, 500, "state_local_tax"));
    const added = await ingest(NEW_YORK);
    expect(added.askAgain).toEqual(expect.arrayContaining([CALIFORNIA, interest]));
    expect(store.get(interest)?.value).toBeNull();
    // The owner confirms all $6,000 while resident, plus the earlier $500.
    keep(factOf(CALIFORNIA, 6000, "state_local_tax"));
    keep(factOf(interest, 6500, "state_local_tax"));
    expect((await ingest(NEW_YORK)).askAgain).toBeUndefined();
    expect(store.get(interest)?.value).toBe(6500);
    const removed = await correct(key("harlow-water-zero-2040"), { ...NEW_YORK, box11: 0 });
    expect(removed.askAgain).toEqual(expect.arrayContaining([CALIFORNIA, interest]));
    expect(store.get(interest)?.value).toBeNull();
    keep(factOf(interest, 500, "state_local_tax"));
    expect(
      (await ingest({ description: "Other municipal bond", box11: 0, box2: 75 })).askAgain,
    ).toContain(interest);
  });

  it("is taken back and asked again, each for the bonds it is about", async () => {
    expect((await ingest(NOTE)).askAgain).toEqual([OID_AS_PRINTED_KEY]);
    expect(answers()).toEqual([null, 0, 0]);
    expect((await ingest(NEW_YORK)).askAgain).toEqual([CALIFORNIA, PRIVATE_ACTIVITY]);
    expect(answers()).toEqual([null, null, null]);
    expect(store.get(CALIFORNIA)?.category).toBe("state_local_tax");
    // Pending already: nothing more to take back.
    const more = { ...NEW_YORK, box11: 6100 };
    expect((await correct(key("harlow-water-zero-2040"), more)).askAgain).toBeUndefined();
  });

  it("stands when the same form is read again, and for a bond that prints no OID", async () => {
    await ingest(NOTE, NEW_YORK);
    keep(factOf(OID_AS_PRINTED_KEY, true));
    keep(factOf(CALIFORNIA, 6000, "state_local_tax"));
    expect((await ingest(NOTE, NEW_YORK)).askAgain).toBeUndefined();
    const noOid = await ingest({ description: "Bond", box1: 0, box2: 75 });
    expect(noOid.askAgain).toBeUndefined();
    expect(answers()).toEqual([true, 6000, null]);
  });

  it("stands when the same form is read again with its zeros written out", async () => {
    await ingest(NOTE);
    keep(factOf(OID_AS_PRINTED_KEY, true));
    const { note, askAgain } = await ingest({ ...NOTE, box3: 0, box6: 0, box8: 0, box12: "" });
    expect(note).toMatch(/^Already recorded/);
    expect(askAgain).toBeUndefined();
    expect(answers()[0]).toBe(true);
  });

  it("is taken back when a bond's other interest turns out to be tax-exempt", async () => {
    const coupon = { description: "Harlow Water 3% 2035", box2: 75 };
    await ingest({ ...coupon, box1: 0 });
    const exempt = await correct(key("harlow-water-3-2035"), { ...coupon, box11: 0 });
    expect(exempt.askAgain).toEqual([CALIFORNIA]);
  });

  it("counted a tax-exempt bond that is taken back", async () => {
    await ingest(NEW_YORK);
    keep(factOf(CALIFORNIA, 6000, "state_local_tax"));
    const gone = await correct(key("harlow-water-zero-2040"), { ...NEW_YORK, box11: 0 });
    expect(gone.askAgain).toEqual([CALIFORNIA]);
  });

  it("can count a tax-exempt bond's box 2 too, with or without OID", async () => {
    const { askAgain } = await ingest({ ...NEW_YORK, box2: 90 });
    expect(askAgain).toEqual([CALIFORNIA, PRIVATE_ACTIVITY]);
    keep(factOf(CALIFORNIA, 90, "state_local_tax"));
    keep(factOf(PRIVATE_ACTIVITY, 0, "other"));
    const couponOnly = { description: "Harlow Water 3% 2035", box11: 0, box2: 75 };
    expect((await ingest(couponOnly)).askAgain).toEqual([CALIFORNIA]);
  });

  it("stands when it is a false: each bond then asks its own", async () => {
    keep(factOf(OID_AS_PRINTED_KEY, false));
    expect((await ingest(NOTE)).askAgain).toBeUndefined();
    expect(answers()).toEqual([false, 0, 0]);
  });
});

describe("record-tax-facts with a bond's right OID", () => {
  const RIGHT_OID = makeTaxableOidKey(key("912000ab1"));
  const record = (value: unknown) =>
    run(recordTaxFacts, {
      facts: [{ category: "investment_income", key: RIGHT_OID, value, sourceNote: "said" }],
    });

  it("refuses a printedOid that is not the form's, and says what the form prints", async () => {
    // Before any form is on file there is nothing to compare.
    await record({ oid: 6900, printedOid: 8900 });
    await ingest({ description: "STRIPS 2040", cusip: "912000AB1", box8: 9000, box6: 100 });
    await expect(record({ oid: 7000, printedOid: 8900 })).rejects.toThrow(
      /^Nothing was recorded\..* an OID of 9000, not 8900\./,
    );
    expect(store.get(RIGHT_OID)?.value).toEqual({ oid: 6900, printedOid: 8900 });
    for (const value of [{ oid: 7000, printedOid: 9000 }, "as_printed"]) {
      await record(value);
      expect(store.get(RIGHT_OID)?.value).toEqual(value);
    }
  });
});

describe("a child's 1099-OID", () => {
  const JUNE = "june-arlo";
  const childKey = makeChildInvestmentIncomeFactKey(JUNE);
  const ingestChild = (...bonds: object[]) => run(ingest1099Oid, { dependentSlug: JUNE, bonds });
  const formKey = `dependent.${JUNE}.form_1099_oid.granite--00077ald1`;
  const correctChild = (bond: object) =>
    run(ingest1099Oid, { dependentSlug: JUNE, bonds: [bond], corrects: formKey });
  const TIPS = { description: "TIPS 0.125% 2032", box8: 90 };
  const CITY = { description: "Harlow Water zero 2040", box10: 5, box11: 200 };

  beforeEach(() => {
    const dependent = { key: makeDependentFactKey(JUNE), category: "dependents", value: {} };
    store.set(dependent.key, dependent as TaxFactRow);
  });

  it("adds each bond to the child's income, less box 6, and nothing to the parents'", async () => {
    const result = await ingestChild({ ...NOTE, box3: 20, box6: 84 }, TIPS, {
      ...CITY,
      privateActivityOid: 50,
    });
    expect(result).toMatchObject({ factKeys: [childKey], boxesNotOnChildFact: ["box3"] });
    expect(store.get(childKey)?.value).toEqual({
      taxableInterest: 1716,
      usObligationInterest: 90,
      taxExemptInterest: 200,
      privateActivityBondInterest: 50,
    });
    expect([...store.values()].map((row) => row.category)).not.toContain("investment_income");
  });

  it("names the child's other bonds, and takes back none of the user's answers", async () => {
    keep(factOf(OID_AS_PRINTED_KEY, true));
    await ingest(NOTE);
    keep(factOf(OID_AS_PRINTED_KEY, true));
    await ingestChild(NOTE);
    const { otherBonds, askAgain } = await ingestChild(TIPS);
    expect(otherBonds).toMatchObject([{ description: NOTE.description, oid: 1260 }]);
    expect(askAgain).toBeUndefined();
    await correctChild({ description: NOTE.description, cusip: NOTE.cusip, box1: 0 });
    expect(store.get(childKey)?.value).toMatchObject({ taxableInterest: 90 });
  });

  it("names the child's same bond under another account's slug, and not the user's", async () => {
    await ingest(NOTE);
    const child = { dependentSlug: JUNE, bonds: [NOTE] };
    expect((await run(ingest1099Oid, child)).otherBonds).toEqual([]);
    const ugma = { ...child, accountSlug: "ugma", anotherForm: 2 };
    const { otherBonds } = await run(ingest1099Oid, ugma);
    expect(otherBonds.map((bond) => bond.factKey)).toEqual([formKey]);
  });

  it("counts a form read twice once, and names one that a later call replaces", async () => {
    await run(ingest1099Int, { dependentSlug: JUNE, box1: 100 });
    await ingestChild(NOTE);
    expect((await ingestChild(NOTE)).note).toMatch(/^Already recorded/);
    expect(store.get(childKey)?.value).toMatchObject({ taxableInterest: 1810 });
    await expect(ingestChild({ ...NOTE, box1: 300 })).rejects.toThrow(formKey);
    expect((await correctChild({ ...NOTE, box1: 300 })).note).toMatch(/^Replaced/);
    expect(store.get(childKey)?.value).toMatchObject({ taxableInterest: 850 });
  });

  it("asks for the private activity part of a tax-exempt bond before it records", async () => {
    await expect(ingestChild(TIPS, CITY)).rejects.toThrow(/privateActivityOid, 0 when none/);
    expect(store.has(childKey)).toBe(false);
  });

  it("takes a deflation adjustment off Treasury interest, and refuses one with none", async () => {
    const deflated = { ...TIPS, box8: -38.2 };
    await expect(ingestChild(deflated)).rejects.toThrow(/record it first/);
    await expect(ingestChild({ ...deflated, box6: 12 })).rejects.toThrow(/more than its OID/);
    await run(ingest1099Int, { dependentSlug: JUNE, box3: 100 });
    await ingestChild(deflated);
    expect(store.get(childKey)?.value).toMatchObject({ usObligationInterest: 61.8 });
  });
});
