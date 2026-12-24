/*
 * Forms 1099-OID on a whole return: Schedule B's payer rows and OID
 * Adjustment, Form 1040 lines 2a and 2b while a bond's OID is not known, and
 * California's lines for tax-exempt OID. The base is alex, a California return
 * with one W-2 and no interest. Sources: irs-1040sb-inst-2025::sec::line-1::b03,
 * b04 and ::general-instructions::b01.
 */

import { describe, expect, it } from "vitest";
import {
  AMT_KEYS,
  BOND_PREMIUM_ELECTION_KEY,
  caScheduleCaAdditionKey,
  FOREIGN_TAX_CREDIT_KEYS,
  makeDividendFactKey,
  makeInterestFactKey,
  makeOidFactKey,
  makeTaxableOidKey,
  OID_AS_PRINTED_KEY,
  type InterestFactValue,
  type OidBoxes,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { MORE_PAYERS_GAP } from "../../../../src/federal/schedule-b/bindings.js";
import {
  PREMIUM_OVER_INTEREST_GAP,
  TREASURY_PREMIUM_GAP,
} from "../../../../src/federal/schedule-b/bondPremium.js";
import { OID_LOSS_GAP } from "../../../../src/incomeForForms.js";
import { isGap, scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { alexScenario as base } from "../../../scenarios/alex/index.js";

const { row, evaluate } = scenarioHarness(base);
/* alex's answer key prints no Schedule CA; it files here. */
const decisions = base.decisions.filter(
  (each) => each.decisionKey !== "decisions.scope.must_file_schedule_ca",
);
const income = (key: string, value: unknown) => row("investment_income", key, value);
const oid = (account: string, bond: string, boxes: OidBoxes) =>
  income(makeOidFactKey(account, bond), { payerName: `Payer ${account}`, ...boxes });
const form1099Int = (account: string, boxes: Omit<InterestFactValue, "payerName">) =>
  income(makeInterestFactKey(account), { payerName: `Payer ${account}`, ...boxes });
const asPrinted = (answer: boolean) => income(OID_AS_PRINTED_KEY, answer);
const figured = (account: string, bond: string, oid: number, printedOid: number) =>
  income(makeTaxableOidKey(makeOidFactKey(account, bond)), { oid, printedOid });
const amortizes = income(BOND_PREMIUM_ELECTION_KEY, true);

const run = (...facts: TaxFactRow[]) => runWith(facts, []);

function runWith(facts: TaxFactRow[], more: typeof decisions) {
  const view = evaluate([...base.facts, ...facts], [...decisions, ...more]);
  const { value, field } = view;
  const rows = Array.from({ length: 14 }, (_, index) => [
    value("schedule-b", `0.line.1_payer_name_${index + 1}`),
    value("schedule-b", `0.line.1_amount_${index + 1}`),
  ]).filter(([name]) => name !== undefined);
  const reason = (formId: string, id: string) =>
    (field(formId, id) as { reason?: string } | undefined)?.reason;
  return { ...view, rows, reason, pendingFacts: view.pending.pendingFacts };
}

const LINE_2 = "0.line.2_total_interest";
const LINE_4 = "0.line.4_taxable_interest";

describe("Schedule B line 1", () => {
  it("lists one row for all the bonds of an account, then the OID and ABP Adjustments", () => {
    const { rows, value } = run(
      form1099Int("granite", { box1: 218.4, box11: 100 }),
      oid("granite", "tips", { box8: 2914.5 }),
      oid("granite", "note", { box1: 1260, box2: 450, box6: 84 }),
      oid("harborline", "cd", { box1: 640.15 }),
      asPrinted(true),
      amortizes,
    );
    expect(rows).toEqual([
      ["Payer granite", 218],
      ["Payer granite", 4625],
      ["Payer harborline", 640],
      ["Subtotal", 5483],
      ["OID Adjustment", 84],
      ["ABP Adjustment", 100],
    ]);
    expect(value("schedule-b", LINE_2)).toBe(5299);
    expect(value("form-1040", "line.2b")).toBe(5299);
  });

  it("adds the OID Adjustment when more OID is reported than printed", () => {
    const { rows, value } = run(
      oid("cobalt", "strip", { box8: 1480 }),
      asPrinted(false),
      figured("cobalt", "strip", 1600, 1480),
    );
    expect(rows).toEqual([
      ["Payer cobalt", 1480],
      ["Subtotal", 1480],
      ["OID Adjustment", 120],
    ]);
    expect(value("schedule-b", LINE_4)).toBe(1600);
  });

  it("nets bonds that go both ways in one row", () => {
    const { rows, value } = run(
      oid("cobalt", "strip", { box8: 1480 }),
      oid("cobalt", "note", { box1: 312 }),
      asPrinted(false),
      figured("cobalt", "strip", 1105.6, 1480),
      figured("cobalt", "note", 400, 312),
    );
    expect(rows.slice(1)).toEqual([
      ["Subtotal", 1792],
      ["OID Adjustment", 286],
    ]);
    expect(value("schedule-b", LINE_2)).toBe(1506);
  });

  it("shows a deflation adjustment as an OID Adjustment, not in the payer's row", () => {
    const { rows, value } = run(oid("cobalt", "tips", { box8: -38.2, box2: 140 }), asPrinted(true));
    expect(rows).toEqual([
      ["Payer cobalt", 140],
      ["Subtotal", 140],
      ["OID Adjustment", 38],
    ]);
    expect(value("form-1040", "line.2b")).toBe(102);
    expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(102);
  });
});

describe("more payers than line 1 has rows (general-instructions::b01, b02)", () => {
  const banks = (count: number) =>
    Array.from({ length: count }, (_, index) => form1099Int(`${index + 1}`, { box1: 200.4 }));
  const adjusted = [oid("cobalt", "cd", { box1: 500, box6: 10 }), asPrinted(true)];

  it("two payers share a row, each with its amount; the subtotal and the adjustment keep theirs", () => {
    const { rows, value } = run(...banks(12), ...adjusted);
    expect(rows).toHaveLength(14);
    expect(rows.slice(10)).toEqual([
      ["Payer 11", 200],
      ["Payer 12 $200.40; Payer cobalt $500", 700],
      ["Subtotal", 2905],
      ["OID Adjustment", 10],
    ]);
    expect(value("schedule-b", LINE_2)).toBe(2895);
  });

  it("every row holds two or three when there are many", () => {
    const { rows, value } = run(...banks(30), ...adjusted);
    expect(rows).toHaveLength(14);
    expect(rows[0]).toEqual(["Payer 1 $200.40; Payer 2 $200.40", 401]);
    expect(rows[11]).toEqual(["Payer 29 $200.40; Payer 30 $200.40; Payer cobalt $500", 901]);
    expect(value("schedule-b", LINE_2)).toBe(6502);
  });

  /*
   * 24 banks of $100.50, two to a row, and $500 with an adjustment of $10. In
   * all 2,412 and 500 with the cents, or 24 × 101 and 500 with each rounded.
   */
  it.each([
    ["round_total", "Payer 1 $100.50; Payer 2 $100.50", 201, 2912],
    ["sum_rounded_rows", "Payer 1 $101; Payer 2 $101", 202, 2924],
  ])("%s: a shared row adds what it lists, and the rows add to the subtotal", (...expected) => {
    const [rounding, names, amount, subtotal] = expected;
    const half = Array.from({ length: 24 }, (_, index) =>
      form1099Int(`${index + 1}`, { box1: 100.5 }),
    );
    const { rows, value } = runWith(
      [...half, ...adjusted],
      [{ ...decisions[0], decisionKey: "decisions.rounding.schedule_b", decision: rounding }],
    );
    expect(rows[0]).toEqual([names, amount]);
    expect(rows.slice(12)).toEqual([
      ["Subtotal", subtotal],
      ["OID Adjustment", 10],
    ]);
    expect(rows.slice(0, 12).reduce((total, [, each]) => total + Number(each), 0)).toBe(subtotal);
    expect(value("schedule-b", LINE_2)).toBe(subtotal - 10);
  });

  it("names too long for a row are a named gap, and the total still counts them", () => {
    const { reason, value } = run(...banks(150));
    expect(reason("schedule-b", "0.line.1_payer_name_14")).toBe(MORE_PAYERS_GAP);
    expect(value("schedule-b", "0.line.1_amount_14")).toBe(2204);
    expect(value("form-1040", "line.2b")).toBe(30060);
  });

  it("line 5 the same", () => {
    const funds = Array.from({ length: 16 }, (_, index) =>
      income(makeDividendFactKey(`${index + 1}`), { payerName: `Fund ${index + 1}`, box1a: 100 }),
    );
    const { value } = run(...funds);
    expect(value("schedule-b", "0.line.5_payer_name_14")).toBe("Fund 14");
    expect(value("schedule-b", "0.line.5_payer_name_15")).toBe("Fund 15 $100; Fund 16 $100");
    expect(value("schedule-b", "0.line.5_amount_15")).toBe(200);
  });
});

describe("Treasury bond premium above the stated interest (decision schedule-b-1)", () => {
  // The interest and the premium on Form 1099-INT, the inflation adjustment on Form 1099-OID.
  const coupon = form1099Int("granite", { box3: 1187.5, box12: 1903.25 });
  const tips = oid("granite", "tips", { box8: 2914.5 });

  it("reduces the account's OID: no gap", () => {
    const { rows, value } = run(coupon, tips, asPrinted(true), amortizes);
    expect(rows.slice(2)).toEqual([
      ["Subtotal", 4102],
      ["ABP Adjustment", 1903],
    ]);
    expect(value("form-1040", "line.2b")).toBe(2199);
    expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(2199);
  });

  it("is a gap with no OID, and with another account's", () => {
    const elsewhere = oid("cobalt", "tips", { box8: 2914.5 });
    for (const facts of [[coupon], [coupon, elsewhere, asPrinted(true)]]) {
      expect(run(...facts, amortizes).reason("form-1040", "line.2b")).toBe(TREASURY_PREMIUM_GAP);
    }
  });

  it("waits while the OID waits, and is no gap", () => {
    const view = run(coupon, tips, amortizes);
    expect(view.pendingFacts).toContain(OID_AS_PRINTED_KEY);
    expect(isGap(view.field("schedule-b", LINE_2))).toBe(false);
    expect(view.value("schedule-b", LINE_2)).toBeUndefined();
  });

  it("another taxable bond's premium offsets box 2 only, and only with the election", () => {
    const note = oid("granite", "note", { box1: 1260, box2: 50, box10: 80 });
    expect(run(note, asPrinted(true), amortizes).reason("form-1040", "line.2b")).toBe(
      PREMIUM_OVER_INTEREST_GAP,
    );
    const keepsPremium = income(BOND_PREMIUM_ELECTION_KEY, false);
    expect(run(note, asPrinted(true), keepsPremium).value("form-1040", "line.2b")).toBe(1310);
  });
});

describe("Schedule CA line 2 column B with cents", () => {
  it("takes off all of column A when all the interest is Treasury interest", () => {
    // Schedule B rounds each: 1,000 less 301, and 1,000 less 1.
    const premium = [form1099Int("granite", { box3: 1000.4, box12: 300.6 }), amortizes];
    const acquisition = [oid("granite", "note", { box8: 1000.4, box6: 0.6 }), asPrinted(true)];
    for (const [facts, taxable] of [
      [premium, 699],
      [acquisition, 999],
    ] as const) {
      const { value } = run(...facts);
      expect(value("form-1040", "line.2b")).toBe(taxable);
      expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(taxable);
    }
  });
});

describe("who files Schedule B", () => {
  it("files below $1,500 for an adjustment, and not without one", () => {
    const withPremium = run(oid("harborline", "cd", { box1: 640, box6: 40 }), asPrinted(true));
    expect(withPremium.files("schedule-b")).toBe(true);
    expect(withPremium.value("form-1040", "line.2b")).toBe(600);
    const without = run(oid("harborline", "cd", { box1: 640 }), asPrinted(true));
    expect(without.files("schedule-b")).toBe(false);
    expect(without.value("form-1040", "line.2b")).toBe(640);
  });
});

describe("a bond whose OID is not known", () => {
  const muni = oid("granite", "muni", { box11: 750, box2: 10 });
  const california = row("state_local_tax", caScheduleCaAdditionKey("2b"), 0);

  it("with no answer: the lines wait, the answer is pending, and the listed rows print", () => {
    const view = run(oid("cobalt", "strip", { box8: 1480 }), form1099Int("bank", { box1: 900 }));
    expect(view.pendingFacts).toContain(OID_AS_PRINTED_KEY);
    expect(view.rows[1]).toEqual(["Payer cobalt", 1480]);
    expect(view.value("schedule-b", LINE_2)).toBeUndefined();
    expect(isGap(view.field("form-1040", "line.2b"))).toBe(false);
    expect(view.value("form-1040", "line.2b")).toBeUndefined();
    expect(view.value("schedule-ca", "0.line.2b_subtractions")).toBeUndefined();
  });

  it("a gap is line 2b's reason, and the tax-exempt interest stays", () => {
    const view = run(
      oid("cobalt", "tips", { box8: -138, box2: 40 }),
      asPrinted(true),
      muni,
      california,
    );
    expect(isGap(view.field("schedule-b", LINE_4))).toBe(true);
    expect(view.reason("form-1040", "line.2b")).toBe(OID_LOSS_GAP);
    expect(view.value("form-1040", "line.2a")).toBe(760);
  });

  it("does not hold the foreign tax credit", () => {
    const fund = form1099Int("fund", { box1: 50, box6: 5, box7: "Portugal" });
    const creditable = row("foreign", FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable, false);
    const view = run(fund, creditable, oid("cobalt", "strip", { box8: 1480 }));
    expect(view.result.filingInfo.foreignTax?.taxesWaiting).toBe(false);
  });
});

describe("tax-exempt OID", () => {
  const muni = oid("granite", "muni", { box11: 812.4, box6: 62.4 });
  const key = caScheduleCaAdditionKey("2b");
  const answer = (amount: number) => row("state_local_tax", key, amount);
  const COLUMN_C = "0.line.2b_additions";
  const LINE_16 = "line.16_ca_adjustments_additions";

  it("is Form 1040 line 2a net of box 6, and California asks how much it taxes", () => {
    const view = run(muni);
    expect(view.value("form-1040", "line.2a")).toBe(750);
    expect(view.missingOf("schedule-ca")).toContain(key);
    expect(view.value("schedule-ca", COLUMN_C)).toBeUndefined();
    expect(view.value("form-540", LINE_16)).toBeUndefined();
    expect(view.pendingFacts).toContain(AMT_KEYS.privateActivityBondOid);
    expect(view.pendingFacts).not.toContain(OID_AS_PRINTED_KEY);
  });

  it("an answer that was taken back is asked again, with no such form left too", () => {
    const takenBack = row("state_local_tax", key, null);
    for (const facts of [[muni], [form1099Int("bank", { box1: 900, box8: 300 })]]) {
      expect(run(...facts, takenBack).pendingFacts).toContain(key);
    }
  });

  it("the private activity answer that was taken back is asked again, beside a box 2 too", () => {
    const takenBack = row("other", AMT_KEYS.privateActivityBondOid, null);
    const coupon = oid("granite", "coupon", { box11: 91_000, box2: 3000 });
    for (const bond of [muni, coupon]) {
      expect(run(bond, takenBack).pendingFacts).toContain(AMT_KEYS.privateActivityBondOid);
    }
  });

  it("the answer is column C; 0 is an answer", () => {
    expect(run(muni, answer(750)).value("schedule-ca", COLUMN_C)).toBe(750);
    const none = run(muni, answer(0));
    expect(none.missingOf("schedule-ca")).not.toContain(key);
    expect(none.value("schedule-ca", COLUMN_C)).toBeUndefined();
  });
});
