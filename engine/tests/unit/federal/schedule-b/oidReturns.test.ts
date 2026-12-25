/* 2025 Publication 550, OID adjustment; Schedule CA Part I, line 2. */
import { describe, expect, it } from "vitest";
import {
  BOND_PREMIUM_ELECTION_KEY,
  caScheduleCaAdditionKey,
  makeDividendFactKey,
  makeInterestFactKey,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { alexScenario as base } from "../../../scenarios/alex/index.js";

const { row, evaluate } = scenarioHarness(base);
const decisions = base.decisions.filter(
  (each) => each.decisionKey !== "decisions.scope.must_file_schedule_ca",
);
const run = (...facts: TaxFactRow[]) => evaluate([...base.facts, ...facts], decisions);
const income = (key: string, value: unknown) => row("investment_income", key, value);
const asset = (key: string, boxes: object) => income(key, { payerName: "Granite", ...boxes });
const note = "account.granite.oid.note";
const asPrinted = "interest.oid_as_printed";
const confirmed = income(asPrinted, true);
const bank = makeInterestFactKey("granite");
const key = caScheduleCaAdditionKey("2b");
const addition = (amount: number, taxExemptInterest: number) =>
  row("state_local_tax", key, { amount, taxExemptInterest });

describe("1099-OID on the return", () => {
  it("lists the gross note, then the premium, and taxes only the difference", () => {
    const { value } = run(asset(note, { box1: 1260, box2: 450, box6: 84 }), confirmed);
    expect(value("schedule-b", "0.line.1_amount_1")).toBe(1710);
    expect(value("schedule-b", "0.line.1_payer_name_3")).toBe("OID Adjustment");
    expect(value("schedule-b", "0.line.1_amount_3")).toBe(84);
    expect(value("form-1040", "line.2b")).toBe(1626);
  });

  it("uses Treasury OID to absorb premium beyond the coupon", () => {
    const { value } = run(
      asset(bank, { box3: 1187.5, box12: 1903.25 }),
      income(BOND_PREMIUM_ELECTION_KEY, true),
      asset(note, { box8: 2914.5 }),
      confirmed,
    );
    expect(value("form-1040", "line.2b")).toBe(2199);
    expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(2199);
  });

  it("counts box 2 beside box 8 as Treasury interest too", () => {
    const { value } = run(asset(note, { box8: 100, box2: 15 }), confirmed);
    expect(value("form-1040", "line.2b")).toBe(115);
    expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(115);
  });

  it("asks once on the combined net of a muni, an INT and a fund, even after a small edit", () => {
    const muni = asset(note, { box11: 812.4, box6: 62.4 });
    const int = asset(bank, { box8: 100 });
    const fund = asset(makeDividendFactKey("granite"), { box12: 200 });
    const before = run(int, fund, addition(200, 300), muni);
    expect(before.value("form-1040", "line.2a")).toBe(1050);
    expect(before.pending.pendingFacts.filter((ask) => ask === key)).toEqual([key]);
    expect(before.value("schedule-ca", "0.line.2b_additions")).toBeUndefined();
    // A fund below the 50% threshold counts whole. The INT is California interest.
    const settled = addition(950, 1050);
    expect(run(int, fund, muni, settled).value("schedule-ca", "0.line.2b_additions")).toBe(950);
    const corrected = asset(note, { box11: 812.41, box6: 62.4 });
    expect(run(int, fund, settled, corrected).pending.pendingFacts).toContain(key);
  });

  it("records a closed CD's interest, penalty and withholding separately", () => {
    const cd = asset(note, { box1: 640.15, box3: 118.2, box4: 35 });
    const { value } = run(cd, confirmed);
    expect(value("form-1040", "line.2b")).toBe(640);
    expect(value("schedule-1", "1.line.18")).toBe(118);
    expect(value("form-1040", "line.25b")).toBe(35);
  });

  it("waits once for all bonds, then for the STRIPS figure and the CD separately", () => {
    const cd = "account.harbor.oid.cd";
    const bonds = [asset(note, { box8: 1480 }), asset(cd, { box1: 312 })];
    expect(run(...bonds).pending.pendingFacts.filter((ask) => ask === asPrinted)).toEqual([
      asPrinted,
    ]);
    const each = income(asPrinted, false);
    const figure = income(note + ".taxable_oid", { oid: 1105.6, printedOid: 1480 });
    const accepts = income(cd + ".taxable_oid", "as_printed");
    const waiting = run(...bonds, each);
    expect(waiting.pending.pendingFacts).toEqual(expect.arrayContaining([figure.key, accepts.key]));
    const { value } = run(...bonds, each, figure, accepts);
    expect(value("form-1040", "line.2b")).toBe(1418);
    expect(value("schedule-ca", "0.line.2b_subtractions")).toBe(1106);
    const corrected = run(asset(note, { box8: 1490 }), each, figure);
    expect(corrected.pending.pendingFacts).toContain(figure.key);
    expect(corrected.value("form-1040", "line.2b")).toBeUndefined();
  });

  it("adds no OID questions on a return with a 1099-INT alone", () => {
    const { pending, value } = run(asset(bank, { box1: 400 }));
    expect(pending.pendingFacts.some((ask) => ask.includes("oid"))).toBe(false);
    expect(value("form-1040", "line.2b")).toBe(400);
  });
});
