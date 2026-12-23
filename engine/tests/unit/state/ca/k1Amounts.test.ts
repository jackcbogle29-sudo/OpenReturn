/*
 * A K-1's California interest, dividends, tax-exempt interest and capital gain
 * (state/ca/k1California.ts, k1CapitalGain.ts, schedule-ca/k1Differences.ts).
 * The California Schedule K-1 sends column (c) of its interest and dividend
 * lines to Schedule CA lines 2 and 3, column B or C, and its capital gain to
 * Schedule D (540) line 2 (ca-565-sched-k1-inst-2025::sec::line-5-interest-income::b01,
 * ::line-6-dividends::b01,
 * ::line-8-and-line-9-net-short-term-and-net-long-term-capital-gain-loss::b01).
 * The base is the synthetic mat couple ($210,000 of wages, $420 of bank
 * interest: $210,420), moved to California, with partnership K-1s in place of
 * the trust's.
 */

import { describe, expect, it } from "vitest";
import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  CA_RESIDENCY_FACT_KEYS,
  K1_CATEGORY,
  caScheduleCaSubtractionKey,
  makeInterestFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  type K1Box,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { matScenario as base } from "../../../scenarios/synthetic/mat/index.js";

const OWN_INCOME = 210420;
const CA_KEYS = [
  "decisions.scope.must_file_ca_540",
  "decisions.scope.ca_residency",
  "decisions.scope.must_file_540nr",
];

const NOT_STATED = [
  "health_coverage.full_year_mec",
  "identity.address.county",
  "use_tax.owed_amount",
];

const fact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});

const decision = (key: string, value: unknown): AIDecisionRow =>
  decisionRow({
    userId: base.userId,
    taxYear: base.taxYear,
    key,
    decision: value,
    rationale: "test",
  });

interface Fund {
  id: string;
  boxes: K1Box[];
  holding?: K1HoldingFactValue;
}

const holdingKey = (id: string) => makeK1HoldingFactKey(id);

function fundFacts({ id, boxes, holding }: Fund): TaxFactRow[] {
  const k1 = {
    form: "1065",
    entityName: `Fund ${id}`,
    entityEin: "00-0004242",
    boxes,
  };
  const owner: K1HoldingFactValue = {
    owner: "taxpayer",
    materiallyParticipated: false,
    allInvestmentAtRisk: true,
    partnershipBasisAtStart: 80000,
    ...holding,
  };
  return [
    fact(K1_CATEGORY, makePartnershipK1FactKey(id), k1),
    fact(K1_CATEGORY, holdingKey(id), owner),
  ];
}

const RESIDENT = [
  decision("decisions.scope.must_file_ca_540", true),
  decision("decisions.scope.ca_residency", "full_year"),
];
const NONRESIDENT = [
  decision("decisions.scope.must_file_ca_540", false),
  decision("decisions.scope.must_file_540nr", true),
  decision("decisions.scope.ca_residency", "non_resident"),
];

function california(
  funds: Fund[],
  extra: { facts?: TaxFactRow[]; decisions?: AIDecisionRow[]; residency?: AIDecisionRow[] } = {},
) {
  const added = [...funds.flatMap(fundFacts), ...(extra.facts ?? [])];
  const replaced = new Set(added.map((row) => row.key));
  const result = evaluateScenario({
    filing: { id: "k1-california-test", taxYear: base.taxYear },
    facts: [
      ...base.facts.filter((row) => row.category !== K1_CATEGORY && !replaced.has(row.key)),
      ...added,
    ],
    decisions: [
      ...base.decisions.filter((row) => !CA_KEYS.includes(row.decisionKey)),
      ...(extra.residency ?? RESIDENT),
      ...(extra.decisions ?? []),
    ],
  });
  const field = (fieldId: string) =>
    result.forms.get(fieldId.split(".")[0]!)?.fields.find((entry) => entry.fieldId === fieldId)
      ?.result;
  const value = (fieldId: string) => {
    const found = field(fieldId);
    return found?.ok ? found.value : undefined;
  };
  const files = (formId: string) => result.filingInfo.mustFile?.[formId]?.value === true;
  // The base return is a Texas one: it lacks three California answers that no K-1 asks.
  const pending = pendingInputs(result).pendingFacts.filter((key) => !NOT_STATED.includes(key));
  return { field, value, files, pending };
}

const CA_AGI = "form-540.line.17_ca_agi";
const ADDITIONS_TOTAL = "schedule-ca.3.line.c27_additions";
const scheduleCa = (line: string) => `schedule-ca.0.line.${line}`;
const scheduleD = (line: string) => `schedule-d-ca.3.line.${line}`;

const gainFund = (gain: number, california?: number, holding: K1HoldingFactValue = {}): Fund => ({
  id: "gain",
  boxes: [{ box: "9a", amount: gain }],
  holding: { ...holding, californiaCapitalGain: california },
});

describe("a K-1's California capital gain", () => {
  it("files Schedule D (540) with 9,000 on line 2 when the federal gain is 5,000", () => {
    const { value, files, pending } = california([gainFund(5000, 9000)]);
    expect(files("schedule-d-ca")).toBe(true);
    expect(value(scheduleD("2.gain"))).toBe(9000);
    expect(value(scheduleD("10"))).toBe(5000);
    expect(value(scheduleD("11"))).toBe(9000);
    expect(value(scheduleD("12b"))).toBe(4000);
    expect(value(scheduleCa("7a_additions"))).toBe(4000);
    // 210,420 + 5,000 + 4,000
    expect(value(CA_AGI)).toBe(219420);
    expect(pending).toEqual([]);
  });

  it("takes a California loss against a federal gain: 5,000 + 2,000 less income", () => {
    const { value } = california([gainFund(5000, -2000)]);
    expect(value(scheduleD("2.loss"))).toBe(2000);
    expect(value(scheduleD("12a"))).toBe(7000);
    expect(value(CA_AGI)).toBe(OWN_INCOME - 2000);
  });

  it("files nothing when the California gain is the federal one, cents aside", () => {
    const { value, files, pending } = california([gainFund(5000.4, 5000)]);
    expect(files("schedule-d-ca")).toBe(false);
    expect(value(CA_AGI)).toBe(OWN_INCOME + 5000);
    expect(pending).toEqual([]);
  });

  it("asks for a gain nobody stated, and California income waits for it", () => {
    const { field, value, files, pending } = california([gainFund(5000)]);
    expect(pending).toEqual([holdingKey("gain")]);
    expect(files("schedule-d-ca")).toBe(false);
    expect(field(scheduleCa("7a_additions"))).toMatchObject({ ok: false });
    expect(field(scheduleCa("7a_additions"))).not.toHaveProperty("unsupported");
    expect(value(ADDITIONS_TOTAL)).toBeUndefined();
    expect(value(CA_AGI)).toBeUndefined();
  });

  it("does not ask when the return's decision says that California's gains are the federal ones", () => {
    const { value, pending } = california([gainFund(5000)], {
      decisions: [decision("decisions.scope.must_file_schedule_d_ca", false)],
    });
    expect(pending).toEqual([]);
    expect(value(CA_AGI)).toBe(OWN_INCOME + 5000);
  });

  it("takes a California gain on a K-1 with no federal gain", () => {
    const { value } = california([
      { id: "gain", boxes: [{ box: "9a", amount: 0 }], holding: { californiaCapitalGain: 4000 } },
    ]);
    expect(value(scheduleD("12b"))).toBe(4000);
    expect(value(CA_AGI)).toBe(OWN_INCOME + 4000);
  });

  it("combines the K-1s on line 2, each with its own amount", () => {
    const { value } = california([
      gainFund(5000, 9000),
      {
        id: "loss",
        boxes: [{ box: "8", amount: -1000 }],
        holding: { californiaCapitalGain: -1000 },
      },
    ]);
    expect(value(scheduleD("2.gain"))).toBe(8000);
    expect(value(scheduleD("12b"))).toBe(4000);
  });
});

describe("a K-1 capital loss that a federal limit cuts", () => {
  // Basis 4,000 and a loss of 10,000: 4,000 is allowed, 3,000 of it this year (Schedule D line 21).
  const limited = (stated: number) => gainFund(-10000, stated, { partnershipBasisAtStart: 4000 });
  // Another reason to file Schedule D (540): 500 of carryover for California, 1,000 federal.
  const carryovers = [
    fact("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, 1000),
    fact("capital_gains", CA_CAPITAL_LOSS_CARRYOVER_KEY, 500),
  ];

  it("is the federal amount after the limit when the California K-1 prints the same loss", () => {
    const { value, files } = california([limited(-10000)]);
    expect(files("schedule-d-ca")).toBe(false);
    expect(value(CA_AGI)).toBe(OWN_INCOME - 3000);
  });

  it("puts the allowed 4,000, not the printed 10,000, on Schedule D (540) line 2", () => {
    const { value } = california([limited(-10000)], { facts: carryovers });
    expect(value(scheduleD("2.loss"))).toBe(4000);
    // 4,000 + 500 carried in
    expect(value(scheduleD("7"))).toBe(4500);
  });

  it("is a gap when the California K-1 prints another loss", () => {
    const { field, value } = california([limited(-12000)]);
    expect(field(scheduleD("4"))).toMatchObject({ unsupported: true });
    expect(field(scheduleCa("7a_subtractions"))).toMatchObject({ unsupported: true });
    expect(value(CA_AGI)).toBeUndefined();
  });
});

describe("a K-1's California interest and dividends", () => {
  const portfolio = (holding: K1HoldingFactValue, id = "bonds"): Fund => ({
    id,
    boxes: [
      { box: "5", amount: 3000 },
      { box: "6a", amount: 2000 },
      { box: "18", code: "A", amount: 1500 },
    ],
    holding,
  });
  const NONE: K1HoldingFactValue = {
    californiaInterestAdjustment: 0,
    californiaTaxExemptInterestAdjustment: 0,
    californiaDividendAdjustment: 0,
  };

  it("subtracts 400 of Treasury interest in column B and adds 1,200 of municipal interest in column C", () => {
    const { value, pending } = california([
      portfolio({
        ...NONE,
        californiaInterestAdjustment: -400,
        californiaTaxExemptInterestAdjustment: 1200,
        californiaDividendAdjustment: -50,
      }),
    ]);
    expect(value(scheduleCa("2b_subtractions"))).toBe(400);
    expect(value(scheduleCa("2b_additions"))).toBe(1200);
    expect(value(scheduleCa("3b_subtractions"))).toBe(50);
    expect(value(scheduleCa("3b_additions"))).toBeUndefined();
    // 210,420 + 3,000 + 2,000 = 215,420 federal; + 1,200 - 400 - 50
    expect(value(CA_AGI)).toBe(216170);
    expect(pending).toEqual([]);
  });

  it("makes no entry when the owner states no difference", () => {
    const { value, pending } = california([portfolio(NONE)]);
    expect(value(scheduleCa("2b_subtractions"))).toBeUndefined();
    expect(value(scheduleCa("2b_additions"))).toBeUndefined();
    expect(value(CA_AGI)).toBe(215420);
    expect(pending).toEqual([]);
  });

  it.each([
    "californiaInterestAdjustment",
    "californiaTaxExemptInterestAdjustment",
    "californiaDividendAdjustment",
  ] as const)("asks for %s, and California income waits for it", (missing) => {
    const { value, pending } = california([portfolio({ ...NONE, [missing]: undefined })]);
    expect(pending).toEqual([holdingKey("bonds")]);
    expect(value(ADDITIONS_TOTAL)).toBeUndefined();
    expect(value(CA_AGI)).toBeUndefined();
  });

  it("asks only for the amounts the federal K-1 has", () => {
    const { pending } = california([
      {
        id: "bonds",
        boxes: [{ box: "5", amount: 3000 }],
        holding: { californiaInterestAdjustment: 0 },
      },
    ]);
    expect(pending).toEqual([]);
  });

  it("keeps each K-1's difference: one's 400 less and another's 300 more do not net", () => {
    const { value } = california([
      portfolio({ ...NONE, californiaInterestAdjustment: -400 }),
      portfolio({ ...NONE, californiaInterestAdjustment: 300 }, "notes"),
    ]);
    expect(value(scheduleCa("2b_subtractions"))).toBe(400);
    expect(value(scheduleCa("2b_additions"))).toBe(300);
  });

  it("adds to the 1099-INT box 3 interest and the stated U.S. obligations on column B", () => {
    const { value } = california([portfolio({ ...NONE, californiaInterestAdjustment: -400 })], {
      facts: [
        fact("investment_income", makeInterestFactKey("treasury"), {
          payerName: "Tear Direct",
          box3: 250,
        }),
        fact("state_local_tax", caScheduleCaSubtractionKey("2b"), 30),
      ],
    });
    expect(value(scheduleCa("2b_subtractions"))).toBe(680);
  });

  it("asks the same amounts, and column E, on a Form 540NR return", () => {
    const { pending, value } = california(
      [portfolio({ ...NONE, californiaInterestAdjustment: undefined })],
      { residency: NONRESIDENT },
    );
    expect(pending).toContain(holdingKey("bonds"));
    expect(pending).toContain("ca_540nr.california_amount.2b");
    expect(pending).toContain("ca_540nr.california_amount.3b");
    expect(pending).toContain(CA_RESIDENCY_FACT_KEYS.taxpayer);
    expect(value("schedule-ca-540nr.0.line.2b_subtractions")).toBeUndefined();
    const stated = california([portfolio({ ...NONE, californiaInterestAdjustment: -400 })], {
      residency: NONRESIDENT,
    });
    expect(stated.pending).not.toContain(holdingKey("bonds"));
    expect(stated.value("schedule-ca-540nr.0.line.2b_subtractions")).toBe(400);
  });

  it("asks nothing on a return with no California form", () => {
    const { pending } = california([portfolio({}), gainFund(5000)], {
      residency: [
        decision("decisions.scope.must_file_ca_540", false),
        decision("decisions.scope.ca_residency", "non_resident"),
      ],
    });
    expect(pending).toEqual([]);
  });
});
