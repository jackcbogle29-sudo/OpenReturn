/*
 * Publicly traded partnerships (PTPs): each one's passive items are a pool of
 * their own, off Form 8582
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10 to ::b14).
 * Single, Florida; made-up entities. Every amount is worked by hand in the
 * comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  isK1FactKey,
  isK1HoldingFactKey,
  isW2FactKey,
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeTradeFactKey,
  RENTAL_KEYS,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import {
  itemsOf,
  priorYearItemsOf,
  type PassThroughEntity,
} from "../../../../src/federal/passThrough/items.js";
import { applyLossLimits } from "../../../../src/federal/passThrough/limits.js";
import { isGap, scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";

const harness = scenarioHarness(base);

/* The return's own facts with these wages and no K-1. */
const withWages = (wages: number) =>
  base.facts
    .filter(({ key }) => !isK1FactKey(key) && !isK1HoldingFactKey(key))
    .map((fact) =>
      isW2FactKey(fact.key)
        ? { ...fact, value: { ...(fact.value as W2FactValue), box1: wages, box5: wages } }
        : fact,
    );

const INVESTOR: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  realEstateProfessional: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 90000,
};

const NAMES = { pipeline: "Saltgrass Pipelines LP", timber: "Fernhill Timber LP" } as const;

const unitsK1 = (
  id: keyof typeof NAMES,
  boxes: K1Box[],
  more: Partial<PartnershipK1FactValue> = {},
): PartnershipK1FactValue => ({
  form: "1065",
  entityName: NAMES[id],
  entityEin: id === "pipeline" ? "00-0008301" : "00-0008302",
  partnerType: "limited",
  publiclyTraded: true,
  boxes,
  ...more,
});

/* A PTP's K-1 and the answers of an owner who only holds its units. */
const units = (
  id: keyof typeof NAMES,
  boxes: K1Box[],
  answers: K1HoldingFactValue = {},
  more: Partial<PartnershipK1FactValue> = {},
): TaxFactRow[] => [
  harness.row("k1", makePartnershipK1FactKey(id), unitsK1(id, boxes, more)),
  harness.row("k1", makeK1HoldingFactKey(id), { ...INVESTOR, ...answers }),
];

/* A loss carried with nothing in boxes 1 to 3 this year: the holding says whose it is. */
const PIPELINE_LOSS = { passive: 12000, passiveByItem: { ordinaryBusinessLoss: 12000 } };

/* A fund that is not a PTP, with passive business income. */
const fund = (amount: number) => [
  harness.row("k1", makePartnershipK1FactKey("fund"), {
    form: "1065",
    entityName: "Harbor Fund LP",
    entityEin: "00-0008303",
    partnerType: "limited",
    boxes: [{ box: "1", amount }],
  }),
  harness.row("k1", makeK1HoldingFactKey("fund"), { ...INVESTOR, netIncomeSource: "none" }),
];

/* The return's own rental with active participation and a loss of 12,000. */
const RENTAL = [
  harness.row("rental", makeRentalFactKey("elm-street"), {
    propertyType: "single_family",
    address: { street: "9 Elm Street", city: "Tampa", state: "FL", zip: "33602" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { repairs: 22000 },
    activeParticipation: true,
    allInvestmentAtRisk: true,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
    qualifiedBusiness: false,
    specifiedService: false,
  }),
  harness.row("rental", RENTAL_KEYS.realEstateProfessional, false),
  harness.row("rental", RENTAL_KEYS.paymentsRequire1099, false),
];

/* The sale of all of the pipeline units, held more than a year: 20,000 of basis, this year's box 1 in it. */
const SALE_KEY = makeTradeFactKey("private", "pipeline-units");
const sale = (gain: number) =>
  harness.row("investment_income", SALE_KEY, {
    tradeId: "pipeline-units",
    description: "Units, Saltgrass Pipelines LP",
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: 20000 + gain,
    costBasis: 20000,
    noShareCount: true,
  });
const sold = (gain: number, box1 = 0): K1HoldingFactValue => ({
  partnershipBasisAtStart: 20000 - box1,
  disposedOfEntirely: true,
  gainOnDisposition: gain,
  dispositionSaleKeys: [SALE_KEY],
});
const SALE_DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("pipeline-units"), "partII.boxF"),
];

function evaluate(wages: number, ...facts: TaxFactRow[][]) {
  const rows = [...withWages(wages), ...facts.flat()];
  const selling = rows.some((row) => row.key === SALE_KEY);
  const run = harness.evaluate(rows, selling ? SALE_DECISIONS : base.decisions);
  return {
    ...run,
    agi: run.value("form-1040", "line.11a"),
    /* Schedule E line 29: columns (g), (h) and (k). */
    line29: [
      run.value("schedule-e", "1.line.29b_totals_col_g"),
      run.value("schedule-e", "1.line.29a_totals_col_h"),
      run.value("schedule-e", "1.line.29a_totals_col_k"),
    ],
  };
}

/* What the passive stage carries to next year. */
function carriedOf(boxes: K1Box[], answers: K1HoldingFactValue = {}) {
  const key = makePartnershipK1FactKey("pipeline");
  const k1 = unitsK1("pipeline", boxes);
  const holding = { ...INVESTOR, ...answers };
  const entity: PassThroughEntity = {
    key,
    holdingKey: makeK1HoldingFactKey("pipeline"),
    form: "1065",
    name: k1.entityName,
    ein: k1.entityEin,
    k1,
    holding,
    items: itemsOf(key, k1),
    priorYearItems: priorYearItemsOf(key, holding, "1065"),
  };
  const [limited] = applyLossLimits([entity], {
    filingStatus: "single",
    otherBusinessLosses: { scheduleCLosses: 0, rentalLosses: 0, unknownKeys: [] },
  });
  return limited.kind === "allowed" ? limited.carried.passive.map(({ amount }) => amount) : limited;
}

describe("a publicly traded partnership with an overall gain", () => {
  /*
   * The instructions' example (::b12) with the loss on Schedule E: 8,000 − 3,500 =
   * 4,500 is nonpassive, column (k); 3,500 is passive income, column (h), and the
   * loss is column (g). NII keeps the net gain: 3.8% of 4,500.
   */
  it("splits income of 8,000 with a carried loss of 3,500 into 4,500 and 3,500", () => {
    const run = evaluate(
      500000,
      units("pipeline", [{ box: "1", amount: 8000 }], { carriedLosses: { passive: 3500 } }),
    );
    expect(run.line29).toEqual([3500, 3500, 4500]);
    // Not reported on Form 8582, so it is on a line of its own, and line 27 is Yes.
    expect(run.value("schedule-e", "1.line.28_row_b_col_a_name")).toBe(
      "PYA Saltgrass Pipelines LP",
    );
    expect(run.value("schedule-e", "1.line.28_row_b_col_g_passive_loss_allowed")).toBe(3500);
    expect(run.value("schedule-e", "1.line.27_yes")).toBe(true);
    expect(run.agi).toBe(504500);
    expect(run.files("form-8582")).toBe(false);
    expect(run.value("form-8960", "0.line.17")).toBe(171);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  it("asks nothing about active participation or the source of its net income", () => {
    const run = evaluate(500000, units("timber", [{ box: "2", amount: 6000 }]));
    expect(run.line29).toEqual([undefined, undefined, 6000]);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  /*
   * Sold at a gain of 5,000: 1,000 + 5,000 − 3,000 = 3,000 overall. Schedule E has
   * only 1,000 of the income, all in column (k). AGI = 500,000 + 5,000 + 1,000 − 3,000.
   */
  it("counts the gain on its sale before it limits the carried loss", () => {
    const run = evaluate(
      500000,
      units("pipeline", [{ box: "1", amount: 1000 }], {
        ...sold(5000, 1000),
        carriedLosses: { passive: 3000 },
      }),
      [sale(5000)],
    );
    expect(run.line29).toEqual([3000, undefined, 1000]);
    expect(run.agi).toBe(503000);
  });
});

describe("a publicly traded partnership with an overall loss", () => {
  // "a net passive loss from a PTP may not be deducted from other passive income" (::b10).
  it("frees nothing with another PTP's or another partnership's income", () => {
    const run = evaluate(
      500000,
      units("pipeline", [{ box: "1", amount: -12000 }]),
      units("timber", [{ box: "1", amount: 5000 }]),
      fund(4000),
    );
    expect(run.line29).toEqual([undefined, 4000, 5000]);
    expect(run.agi).toBe(509000);
    expect(run.files("form-8582")).toBe(false);
    expect(carriedOf([{ box: "1", amount: -12000 }])).toEqual([-12000]);
  });

  /* The income of one of its activities frees the other's loss: 5,000 of 8,000; 3,000 carries. */
  it("is allowed up to its own income", () => {
    const boxes = [
      { box: "1", amount: 5000 },
      { box: "2", amount: -8000 },
    ];
    const run = evaluate(500000, units("pipeline", boxes));
    expect(run.line29).toEqual([5000, 5000, undefined]);
    expect(run.agi).toBe(500000);
    expect(carriedOf(boxes)).toEqual([-3000]);
    // 2,000 of income against a carried 9,000: 7,000 carries again.
    expect(carriedOf([{ box: "1", amount: 2000 }], { carriedLosses: { passive: 9000 } })).toEqual([
      -7000,
    ]);
  });

  // Losses "aren't limited" when all of it is sold (::b14): 500,000 + 3,000 − 12,000.
  it("releases every loss when all of the units are sold", () => {
    const run = evaluate(
      500000,
      units("pipeline", [], { ...sold(3000), carriedLosses: PIPELINE_LOSS }),
      [sale(3000)],
    );
    expect(run.line29).toEqual([12000, undefined, undefined]);
    expect(run.agi).toBe(491000);
    expect(run.files("form-8582")).toBe(false);
  });
});

/*
 * "applied separately with respect to items attributable to each publicly traded
 * partnership" (usc-26-2025::sec::s469::k-1): units in two accounts come on two
 * K-1s with one EIN, and are one pool.
 */
describe("one publicly traded partnership on two K-1s", () => {
  const second = (boxes: K1Box[], answers: K1HoldingFactValue = {}) =>
    units("timber", boxes, answers, { entityName: NAMES.pipeline, entityEin: "00-0008301" });

  it("nets the two: a net gain of 600", () => {
    const run = evaluate(
      400000,
      units("pipeline", [{ box: "1", amount: 1000 }]),
      second([{ box: "1", amount: -400 }]),
    );
    expect(run.line29).toEqual([400, 400, 600]);
    expect(run.agi).toBe(400600);
  });

  it("shares the income of one with the loss of the other", () => {
    // 1,000 - 3,000: 1,000 of the loss is allowed.
    const run = evaluate(
      400000,
      units("pipeline", [{ box: "1", amount: 1000 }]),
      second([{ box: "1", amount: -3000 }]),
    );
    expect(run.line29).toEqual([1000, 1000, undefined]);
    expect(run.agi).toBe(400000);
  });

  it("releases the losses only when the units in both accounts are sold", () => {
    // One account sold at a gain of 200: -1,000 + 200 - 500, so 200 of the losses is allowed.
    const first = units("pipeline", [{ box: "1", amount: -1000 }], sold(200, -1000));
    const half = evaluate(400000, first, second([{ box: "1", amount: -500 }]), [sale(200)]);
    expect(half.agi).toBe(400000);
    // Both sold, the second for its basis: every loss. 400,000 + 200 - 1,000 - 500.
    const both = evaluate(
      400000,
      first,
      second([{ box: "1", amount: -500 }], { disposedOfEntirely: true, gainOnDisposition: 0 }),
      [sale(200)],
    );
    expect(both.agi).toBe(398700);
  });
});

describe("what a publicly traded partnership's K-1 prints and nothing asks about", () => {
  it("box 23: its activities are one pool however many they are", () => {
    const run = evaluate(
      400000,
      units(
        "pipeline",
        [
          { box: "1", amount: 1000 },
          { box: "5", amount: 50 },
        ],
        {},
        { moreThanOnePassiveActivity: true },
      ),
    );
    expect(run.agi).toBe(401050);
  });

  // No special allowance (usc-26-2025::sec::s469::k-1): the loss of 5,000 is held back.
  it("a rental with no kind of partner on item G", () => {
    const run = evaluate(
      400000,
      units("pipeline", [{ box: "2", amount: -5000 }], {}, { partnerType: undefined }),
    );
    expect(run.pending.pendingFacts).not.toContain(makeK1HoldingFactKey("pipeline"));
    expect(run.line29[0] ?? 0).toBe(0);
    expect(run.agi).toBe(400000);
  });
});

describe("Form 8582 line 6 next to a publicly traded partnership", () => {
  const partII = (run: ReturnType<typeof evaluate>) => [
    run.value("form-8582", "0.line.6_modified_agi"),
    run.value("form-8582", "0.line.7_line5_minus_line6"),
    run.value("form-8582", "0.line.8_half_of_line7"),
    run.value("form-8582", "0.line.9_special_allowance"),
  ];

  // Line 6 = 110,000 + 5,000; the PTP's income frees none of the rental's loss. AGI = 115,000 − 12,000.
  it("counts its net gain, and Part V leaves it out", () => {
    const run = evaluate(110000, RENTAL, units("timber", [{ box: "1", amount: 5000 }]));
    expect(partII(run)).toEqual([115000, 35000, 17500, 12000]);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-12000);
    expect(run.agi).toBe(103000);
  });

  // The net gain is 1,000 + 5,000 − 3,000, wherever it is reported: line 6 = 113,000.
  it("counts the net gain of units sold at a gain", () => {
    const answers = { ...sold(5000, 1000), carriedLosses: { passive: 3000 } };
    const run = evaluate(110000, RENTAL, units("pipeline", [{ box: "1", amount: 1000 }], answers), [
      sale(5000),
    ]);
    expect(partII(run)).toEqual([113000, 37000, 18500, 12000]);
    expect(run.agi).toBe(101000);
  });

  // The units' own loss is held back and takes nothing off: line 6 = 110,000.
  it("is not lowered by a loss held back", () => {
    const run = evaluate(110000, RENTAL, units("pipeline", [{ box: "1", amount: -9000 }]));
    expect(partII(run)).toEqual([110000, 40000, 20000, 12000]);
    expect(run.agi).toBe(98000);
  });
});

describe("a publicly traded partnership's qualified income (section 199A)", () => {
  const statement = (qualifiedPtpIncome: number) => ({
    section199A: { businessName: NAMES.pipeline, qualifiedPtpIncome },
  });
  const line28 = (run: ReturnType<typeof evaluate>) => run.field("form-8995-a", "1.line.28");

  it("a loss held back in full is no qualified loss this year", () => {
    const run = evaluate(
      500000,
      units("pipeline", [{ box: "1", amount: -12000 }], {}, statement(-12000)),
      units(
        "timber",
        [{ box: "1", amount: 5000 }],
        {},
        {
          section199A: { businessName: NAMES.timber, qualifiedPtpIncome: 5000 },
        },
      ),
    );
    expect(run.value("form-1040", "line.13a")).toBe(1000);
  });

  it("a loss held back in part is a gap", () => {
    const boxes = [
      { box: "1", amount: 5000 },
      { box: "2", amount: -8000 },
    ];
    const run = evaluate(500000, units("pipeline", boxes, {}, statement(-3000)));
    expect(isGap(line28(run))).toBe(true);
  });

  // 20% of 8,000 less the 3,000 of the freed 3,500 that is qualified.
  it("a carried loss freed this year takes its qualified part off", () => {
    const carried = (carriedPassiveQualifiedBusinessLoss?: number) =>
      evaluate(
        500000,
        units(
          "pipeline",
          [{ box: "1", amount: 8000 }],
          { carriedLosses: { passive: 3500 }, carriedPassiveQualifiedBusinessLoss },
          statement(8000),
        ),
      );
    expect(isGap(line28(carried()))).toBe(true);
    const run = carried(3000);
    expect(run.value("form-1040", "line.13a")).toBe(1000);
  });
});
