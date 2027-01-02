/*
 * 2025 State and Local Tax Deduction Worksheet, lines 1–10
 * (irs-1040sa-inst-2025::sec::interest-you-paid::b02–b04).
 */
import { describe, expect, it } from "vitest";
import {
  ITEMIZED_OTHER_KEYS,
  makeCasualtyEventFactKey,
  makeW2FactKey,
  PUERTO_RICO_RESIDENCE_KEY,
  type PuertoRicoResidenceFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";

const filer = { userId: "salt-test", taxYear: 2025 };
const dob = identityFact({ ...filer, suffix: "dob", value: "01/01/1980" });
const { row, decision, evaluate } = scenarioHarness(
  { ...filer, facts: [dob], decisions: [] },
  { formId: "schedule-a", linePrefix: "0.line." },
);

function scheduleA(
  residence?: Partial<PuertoRicoResidenceFactValue>,
  {
    agi = 480000,
    paid = 45000,
    separate = false,
    standard = false,
    electSalesTax = false,
    alsoFiles,
    extra = [],
  }: {
    agi?: number;
    paid?: number;
    separate?: boolean;
    standard?: boolean;
    electSalesTax?: boolean;
    alsoFiles?: "2555" | "4563";
    extra?: TaxFactRow[];
  } = {},
) {
  const facts = [
    dob,
    row("wages", makeW2FactKey("mainland"), {
      owner: "taxpayer",
      employerName: "Mainland",
      box1: agi,
      box17: paid,
    }),
    ...extra,
  ];
  if (residence) facts.push(row("foreign", PUERTO_RICO_RESIDENCE_KEY, residence));
  const decisions = [
    decision("decisions.scope.must_file_federal", true),
    decision("decisions.scope.filing_status", separate ? "married_filing_separately" : "single"),
    decision("decisions.itemize_vs_standard", standard ? "standard" : "itemized"),
  ];
  if (electSalesTax) decisions.push(decision("decisions.itemized.elect_general_sales_tax", true));
  if (alsoFiles) decisions.push(decision(`decisions.scope.must_file_${alsoFiles}`, true));
  return evaluate(facts, decisions);
}

const CAP = "5e_salt_cap";
const TAXES = "7_total_taxes";
const TOTAL = "17_total_itemized_deductions";

describe("Schedule A line 5e with Puerto Rico excluded income", () => {
  // Subtract 30% over $500,000 ($250,000 separate) from $40,000, floor at $10,000, then halve if separate.
  it.each([
    // Separate, AGI, excluded, taxes paid, deduction
    [false, 480000, 50000, 45000, 31000],
    [false, 450000, 50000, 45000, 40000],
    [false, 480000, 120000, 45000, 10000],
    [true, 240000, 60000, 25000, 12500],
    [true, 240000, 200000, 25000, 5000],
    [false, 480000, 250000, 8000, 8000],
    [false, 520000, -20000, 45000, 34000],
    [false, 480000, 20001.49, 45000, 40000],
    [false, 480000, 20001.5, 45000, 39999],
  ] as const)(
    "separate %s, AGI %i, exclusion %f and taxes %i give %i",
    (separate, agi, excludedIncome, paid, expected) => {
      const run = scheduleA(
        { excludedIncome, excludedGrossIncome: Math.max(0, excludedIncome) },
        { agi, separate, paid },
      );
      expect(run.value("form-1040", "line.11b")).toBe(agi);
      expect(run.line("5d_total_state_local_taxes")).toBe(paid);
      expect([run.line(CAP), run.line(TAXES), run.line(TOTAL)]).toEqual([
        expected,
        expected,
        expected,
      ]);
      expect(run.missing).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
    },
  );

  it("uses net business income in the comparison and keeps the deduction-sharing stop", () => {
    const run = scheduleA({ excludedIncome: 50000, excludedGrossIncome: 150000 });
    expect(run.field("form-1040", "line.12e")).toMatchObject({ unsupported: true });
    expect(run.result.deductions.comparison?.federal?.itemized).toBe(31000);
  });

  it("carries the cap into taxable income if gross income is recorded as zero", () => {
    const run = scheduleA({ excludedIncome: 50000, excludedGrossIncome: 0 });

    // 2025 Form 1040 instructions, Tax Computation Worksheet, Section A: 35% × $449,000 − $30,452.75.
    expect(["12e", "15", "16"].map((id) => run.value("form-1040", `line.${id}`))).toEqual([
      31000, 449000, 126697,
    ]);
  });

  it("asks on Schedule A without Schedule 8812 and holds totals even with other amounts", () => {
    const run = scheduleA(
      { excludedGrossIncome: 50000 },
      {
        extra: [
          row("state_local_tax", ITEMIZED_OTHER_KEYS.otherTaxes, 350),
          row("charitable", "charitable.cash", 800),
        ],
      },
    );
    expect(run.files("schedule-8812")).toBe(false);
    expect(run.line("6_other_taxes_amount")).toBe(350);
    expect(run.line("14_total_gifts")).toBe(800);
    expect.soft(run.missing).toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect.soft(run.pending.pendingFacts).toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect
      .soft([run.line(CAP), run.line(TAXES), run.line(TOTAL)])
      .toEqual([undefined, undefined, undefined]);
    expect(run.result.deductions.comparison?.federal).toBeUndefined();
  });

  it.each([
    // Sales tax replaces income tax. Property tax adds to it.
    ["general_sales_tax", 9000, 12000, 12000],
    ["real_estate", 5000, 6000, 11000],
    ["personal_property", 5000, 6000, 11000],
  ] as const)("asks when %s takes line 5d over the floor", (kind, paid, amount, total) => {
    const run = scheduleA(
      {},
      {
        paid,
        electSalesTax: kind === "general_sales_tax",
        extra: [row("state_local_tax", `state_local_tax.${kind}`, amount)],
      },
    );
    expect(run.line("5d_total_state_local_taxes")).toBe(total);
    expect(run.missing).toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect(run.pending.pendingFacts).toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect([run.line(CAP), run.line(TAXES), run.line(TOTAL)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("does not prompt when the standard deduction is chosen and Schedule A does not file", () => {
    const run = scheduleA({}, { standard: true });
    expect(run.files("schedule-a")).toBe(false);
    expect(run.pending.pendingFacts).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
  });

  it("asks when whole-dollar taxes cross the separate return floor", () => {
    const run = scheduleA({}, { separate: true, agi: 240000, paid: 5000.5 });
    expect(run.line("5d_total_state_local_taxes")).toBe(5001);
    expect(run.missing).toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect(run.line(TOTAL)).toBeUndefined();
  });

  it("does not ask without a residence fact or with a stated zero", () => {
    const absent = scheduleA();
    const zero = scheduleA({ excludedIncome: 0, excludedGrossIncome: 0 });
    expect(absent.line(CAP)).toBe(40000);
    expect(absent.missing).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
    expect(zero.missing).toEqual(absent.missing);
    expect(zero.line(TOTAL)).toBe(40000);
  });

  it.each([
    [false, 10000],
    [true, 5000],
  ] as const)("stops at worksheet line 1 if separate %s and taxes %i", (separate, paid) => {
    const run = scheduleA({}, { separate, paid });
    expect(run.line(TOTAL)).toBe(paid);
    expect(run.missing).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
  });

  it.each(["2555", "4563"] as const)(
    "keeps the Form %s stop ahead of a missing amount",
    (alsoFiles) => {
      const run = scheduleA({}, { alsoFiles });
      expect(run.field("schedule-a", `0.line.${CAP}`)).toMatchObject({
        unsupported: true,
        reason: expect.stringContaining(`Form ${alsoFiles}`),
      });
      expect(run.line(TOTAL)).toBeUndefined();
      expect(run.missing).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
    },
  );

  it("asks nothing when Schedule A only carries the increased standard deduction", () => {
    const loss = row("other", makeCasualtyEventFactKey("storm"), {
      description: "Storm",
      federallyDeclaredDisaster: true,
      qualifiedDisasterLoss: true,
      properties: [
        {
          type: "Shed",
          costBasis: 5000,
          fairMarketValueBefore: 5000,
          fairMarketValueAfter: 0,
          reimbursement: 0,
        },
      ],
    });
    const run = scheduleA({}, { standard: true, extra: [loss] });
    expect(run.files("schedule-a")).toBe(true);
    expect(run.result.filingInfo.increasedStandardDeduction).toBe(true);
    expect(run.missing).toEqual([]);
    expect(run.line(CAP)).toBeUndefined();
    expect(run.pending.pendingFacts).not.toContain(PUERTO_RICO_RESIDENCE_KEY);
  });
});
