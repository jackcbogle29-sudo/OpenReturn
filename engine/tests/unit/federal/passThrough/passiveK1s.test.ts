/*
 * Passive K-1s on a whole return: Form 8582 with a K-1's activity in Part IV or
 * V next to the return's own rental, line 6 with K-1s on the return, and the
 * passive S corporation. Single, Florida; made-up entities. Every amount is
 * worked by hand in the comment next to it.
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
  makeSCorporationK1FactKey,
  makeTradeFactKey,
  makeTrustK1FactKey,
  RENTAL_KEYS,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type RentalFactValue,
  type SCorporationK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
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
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
};

function partnership(
  boxes: K1Box[],
  answers: K1HoldingFactValue = {},
  k1: Partial<PartnershipK1FactValue> = {},
  id = "delta",
): TaxFactRow[] {
  return [
    harness.row("k1", makePartnershipK1FactKey(id), {
      form: "1065",
      entityName: "Delta Fund LP",
      entityEin: "00-0008201",
      partnerType: "limited",
      boxes,
      ...k1,
    }),
    harness.row("k1", makeK1HoldingFactKey(id), {
      ...INVESTOR,
      partnershipBasisAtStart: 80000,
      ...answers,
    }),
  ];
}

/* The K-1 of an LLC's manager, who takes part in the decisions on its rental. */
const managedLlc = (boxes: K1Box[], answers: K1HoldingFactValue = {}) =>
  partnership(
    boxes,
    { activelyParticipated: true, ...answers },
    { partnerType: "general", entityName: "Quarry Row LLC", entityEin: "00-0008202" },
    "quarry-row",
  );

function sCorporation(
  boxes: K1Box[],
  answers: K1HoldingFactValue = {},
  k1: Partial<SCorporationK1FactValue> = {},
): TaxFactRow[] {
  return [
    harness.row("k1", makeSCorporationK1FactKey("gull"), {
      form: "1120-S",
      entityName: "Gull Point Marina, Inc.",
      entityEin: "00-0008203",
      sharesAtStart: 100,
      sharesAtEnd: 100,
      boxes,
      ...k1,
    }),
    harness.row("k1", makeK1HoldingFactKey("gull"), {
      ...INVESTOR,
      stockBasisAtStart: 40000,
      ...answers,
    }),
  ];
}

/* The return's own rental, with active participation and this loss. */
function ownRental(loss: number): TaxFactRow[] {
  const rental: RentalFactValue = {
    propertyType: "single_family",
    address: { street: "9 Elm Street", city: "Tampa", state: "FL", zip: "33602" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { repairs: 10000 + loss },
    activeParticipation: true,
    allInvestmentAtRisk: true,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
    qualifiedBusiness: false,
    specifiedService: false,
  };
  return [
    harness.row("rental", makeRentalFactKey("elm-street"), rental),
    harness.row("rental", RENTAL_KEYS.realEstateProfessional, false),
    harness.row("rental", RENTAL_KEYS.paymentsRequire1099, false),
  ];
}

/* The sale of a K-1 interest at a gain of 9,000: no 1099-B, held more than a year. */
const SALE_KEY = makeTradeFactKey("private", "delta-interest");
const SALE = harness.row("investment_income", SALE_KEY, {
  tradeId: "delta-interest",
  description: "Partnership interest, Delta Fund LP",
  dateAcquired: "05/01/2018",
  dateSold: "11/14/2025",
  proceeds: 40000,
  costBasis: 31000,
  noShareCount: true,
});
const SALE_DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("delta-interest"), "partII.boxF"),
];

function evaluate(wages: number, ...facts: TaxFactRow[][]) {
  const rows = [...withWages(wages), ...facts.flat()];
  const run = harness.evaluate(rows, rows.includes(SALE) ? SALE_DECISIONS : base.decisions);
  const lines = (form: string, ids: string[]) => ids.map((id) => run.value(form, id));
  return {
    ...run,
    agi: run.value("form-1040", "line.11a"),
    /* Form 8582 lines 6 to 9. */
    partII: lines("form-8582", [
      "0.line.6_modified_agi",
      "0.line.7_line5_minus_line6",
      "0.line.8_half_of_line7",
      "0.line.9_special_allowance",
    ]),
    /* Schedule E line 28 row A or B, columns (g) to (k). */
    line28: (row: "a" | "b") =>
      lines("schedule-e", [
        `1.line.28_row_${row}_col_g_passive_loss_allowed`,
        `1.line.28_row_${row}_col_h_passive_income`,
        `1.line.28_row_${row}_col_i_nonpassive_loss_allowed`,
        `1.line.28_row_${row}_col_k_nonpassive_income`,
      ]),
  };
}

const INTEREST = [{ box: "5", amount: 100 }];

describe("the return's own rental loss next to a K-1 with interest only", () => {
  // Line 6 = 500,000 + 100. "If line 6 is greater than or equal to line 5", line 9 is 0.
  it("wages 500,000: no special allowance, AGI 500,100", () => {
    const run = evaluate(500000, partnership(INTEREST), ownRental(12000));
    expect(run.partII[0]).toBe(500100);
    expect(run.partII[3]).toBe(0);
    expect(run.agi).toBe(500100);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  // Line 7 = 150,000 − 110,100; line 8 half of it; line 9 the smaller of 12,000 and 19,950.
  it("wages 110,000, a loss of 12,000: all of it allowed, AGI 98,100", () => {
    const run = evaluate(110000, partnership(INTEREST), ownRental(12000));
    expect(run.partII).toEqual([110100, 39900, 19950, 12000]);
    expect(run.agi).toBe(98100);
  });

  // 110,100 − 19,950 = 90,150; 30,000 − 19,950 = 10,050 carries.
  it("wages 110,000, a loss of 30,000: 19,950 allowed, 10,050 carried", () => {
    const run = evaluate(110000, partnership(INTEREST), ownRental(30000));
    expect(run.partII).toEqual([110100, 39900, 19950, 19950]);
    expect(run.agi).toBe(90150);
    expect(run.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(10050);
  });
});

describe("Form 8582 line 6 with a K-1", () => {
  /*
   * Box 5 is not passive (Schedule E column (f)): line 6 = 110,000 + 5,000; line
   * 7 35,000; line 8 17,500; line 9 12,000; AGI 115,000 − 12,000.
   */
  it("counts a trust's box 5 income", () => {
    const trust = [
      harness.row("k1", makeTrustK1FactKey("ash"), {
        form: "1041",
        entityName: "Ash Family Trust",
        entityEin: "00-0008204",
        boxes: [{ box: "5", amount: 5000 }],
      }),
      harness.row("k1", makeK1HoldingFactKey("ash"), { owner: "taxpayer" }),
    ];
    const run = evaluate(110000, trust, ownRental(12000));
    expect(run.partII).toEqual([115000, 35000, 17500, 12000]);
    expect(run.agi).toBe(103000);
  });

  /*
   * A passive interest sold at a gain of 9,000, box 1 −1,000: Part V has the gain
   * in column (a). Line 1d −12,000, line 2d 8,000, line 3 −4,000. The gain is
   * passive income, so line 6 is 145,000, not 154,000: line 7 5,000, line 8
   * 2,500, line 9 the smaller of 4,000 and 2,500. 4,000 − 2,500 = 1,500 of the
   * rental's loss carries. AGI = 145,000 + 9,000 − 1,000 − 10,500.
   */
  it("leaves out the gain on a K-1 interest sold at an overall gain", () => {
    const run = evaluate(
      145000,
      partnership(
        [{ box: "1", amount: -1000 }],
        {
          disposedOfEntirely: true,
          gainOnDisposition: 9000,
          dispositionSaleKeys: [SALE_KEY],
          partnershipBasisAtStart: 32000,
        },
        { finalK1: true },
      ),
      [SALE],
      ownRental(12000),
    );
    expect(run.value("form-1040", "line.7a")).toBe(9000);
    expect(run.partII).toEqual([145000, 5000, 2500, 2500]);
    expect(run.agi).toBe(142500);
  });
});

describe("a K-1's rental real estate with active participation", () => {
  /*
   * Part IV −30,000, Part V +20,000: line 3 −10,000. Wages show line 6 past
   * 150,000, so line 9 is 0, line 11 = 0 + 20,000, and 10,000 carries. AGI =
   * 500,000 + 1,000 interest + 20,000 − 20,000.
   */
  it("goes in Part IV, and shares another K-1's passive income", () => {
    const run = evaluate(
      500000,
      managedLlc([{ box: "2", amount: -30000 }]),
      partnership([
        { box: "1", amount: 20000 },
        { box: "5", amount: 1000 },
      ]),
    );
    expect(run.value("form-8582", "0.line.1b_rental_net_loss")).toBe(30000);
    expect(run.value("form-8582", "0.line.2a_other_net_income")).toBe(20000);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-10000);
    expect(run.partII[0]).toBe(501000);
    expect(run.partII[3]).toBe(0);
    expect(run.value("form-8582", "0.line.11_total_losses_allowed")).toBe(20000);
    expect(run.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(10000);
    expect(run.line28("a")).toEqual([20000, undefined, undefined, undefined]);
    expect(run.line28("b")).toEqual([undefined, 20000, undefined, undefined]);
    expect(run.agi).toBe(501000);
  });

  // 110,000 of wages can leave an allowance, and the stage cannot figure it.
  it("is a gap that says why when the wages do not show line 6 past the limit", () => {
    const run = evaluate(110000, managedLlc([{ box: "2", amount: -30000 }]));
    const column = run.field("schedule-e", "1.line.28_row_a_col_g_passive_loss_allowed");
    expect(isGap(column)).toBe(true);
    expect(JSON.stringify(column)).toContain("special allowance");
    expect(run.agi).toBeUndefined();
  });
});

describe("a K-1 with nothing in boxes 1 to 3 but a passive loss carried from an earlier year", () => {
  // Another fund's 5,000 frees the 3,000: AGI = 500,000 + 5,000 − 3,000.
  it("has a Schedule E row for the loss another K-1's income frees", () => {
    const run = evaluate(
      500000,
      managedLlc([], {
        carriedLosses: { passive: 3000, passiveByItem: { netRentalRealEstateLoss: 3000 } },
        activelyParticipatedWhenLossArose: true,
      }),
      partnership([{ box: "1", amount: 5000 }]),
    );
    expect(run.value("schedule-e", "1.line.28_row_a_col_a_name")).toBe("Quarry Row LLC");
    expect(run.line28("a")).toEqual([3000, undefined, undefined, undefined]);
    expect(run.agi).toBe(502000);
  });
});

describe("a passive S corporation", () => {
  // Line 3 = 6,000 − 10,000; 6,000 allowed, 4,000 carried; the two cancel in AGI.
  it("takes the partnership's income: 6,000 of its 10,000 loss is allowed", () => {
    const run = evaluate(
      500000,
      sCorporation([{ box: "1", amount: -10000 }]),
      partnership([{ box: "1", amount: 6000 }]),
    );
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-4000);
    expect(run.line28("a")).toEqual([6000, undefined, undefined, undefined]);
    expect(run.line28("b")).toEqual([undefined, 6000, undefined, undefined]);
    expect(run.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(4000);
    expect(run.agi).toBe(500000);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  // Form 7203 comes first: 4,000 of the loss is within the basis, and the 6,000 frees it all.
  it("limits the loss to the stock basis before Form 8582", () => {
    const run = evaluate(
      500000,
      sCorporation([{ box: "1", amount: -10000 }], { stockBasisAtStart: 4000 }),
      partnership([{ box: "1", amount: 6000 }]),
    );
    expect(run.line28("a")).toEqual([4000, undefined, undefined, undefined]);
    expect(run.agi).toBe(502000);
  });

  it("with a distribution within basis only: nothing passive, AGI unchanged", () => {
    const run = evaluate(500000, sCorporation([{ box: "16", code: "D", amount: 5000 }]));
    expect(run.agi).toBe(500000);
    expect(run.files("form-8582")).toBe(false);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  /*
   * Passive income stays in net investment income: 3.8% of the smaller of 10,000
   * and 510,000 − 200,000.
   */
  it("with income: column (h), and 380 of net investment income tax", () => {
    const run = evaluate(500000, sCorporation([{ box: "1", amount: 10000 }]));
    expect(run.line28("a")).toEqual([undefined, 10000, undefined, undefined]);
    expect(run.agi).toBe(510000);
    expect(run.value("form-8960", "0.line.4b")).toBeUndefined();
    expect(run.value("form-8960", "0.line.17")).toBe(380);
  });

  // Box 2 with active participation is Part IV, and nothing frees it at 500,000.
  it("with a rental loss (box 2): Part IV, all of it carried", () => {
    const run = evaluate(
      500000,
      sCorporation([{ box: "2", amount: -8000 }], { activelyParticipated: true }),
    );
    expect(run.value("form-8582", "0.line.1b_rental_net_loss")).toBe(8000);
    expect(run.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(8000);
    expect(run.agi).toBe(500000);
  });
});

describe("a business and a rental on one K-1", () => {
  /*
   * Two activities: Part V rows of +5,000 and −8,000 (a limited partner's rental
   * is in Part V). Line 3 −3,000; 5,000 of the rental loss allowed, 3,000 carried.
   */
  it("are two rows, and the business's income frees part of the rental's loss", () => {
    const run = evaluate(
      500000,
      partnership([
        { box: "1", amount: 5000 },
        { box: "2", amount: -8000 },
      ]),
    );
    expect(run.value("form-8582", "1.part5.row_1_col_a_net_income")).toBe(5000);
    expect(run.value("form-8582", "1.part5.row_2_col_b_net_loss")).toBe(8000);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-3000);
    expect(run.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(3000);
    expect(run.value("schedule-e", "1.line.32_total_partnership_s_corp_income")).toBe(0);
    expect(run.agi).toBe(500000);
  });

  /*
   * The statement's −3,000 is 5,000 less 8,000. The K-1 does not say how much of
   * the 3,000 held back is QBI, so the deduction is not figured from a guess.
   */
  it("leave the QBI deduction a gap when a limit holds back part of the loss", () => {
    const statement = {
      businessName: "Delta Fund LP",
      qualifiedBusinessIncome: -3000,
      w2Wages: 0,
      qualifiedPropertyUbia: 0,
      specifiedService: false,
    };
    const k1 = { section199A: statement };
    const run = evaluate(
      500000,
      partnership(
        [
          { box: "1", amount: 5000 },
          { box: "2", amount: -8000 },
          { box: "20", code: "Z" },
        ],
        {},
        k1,
      ),
    );
    const form = run.files("form-8995-a") ? "form-8995-a" : "form-8995";
    expect(JSON.stringify(run.result.forms.get(form)?.fields)).toContain(
      "the held-back loss is QBI",
    );
  });

  it("wait for whose the carried loss is", () => {
    const boxes = [
      { box: "1", amount: 5000 },
      { box: "2", amount: -8000 },
    ];
    const waiting = evaluate(500000, partnership(boxes, { carriedLosses: { passive: 2000 } }));
    expect(waiting.pending.pendingFacts).toContain(makeK1HoldingFactKey("delta"));
    expect(waiting.agi).toBeUndefined();
    // Line 3 = 5,000 − 2,000 − 8,000. The business has an overall gain: its 2,000 is allowed.
    const split = evaluate(
      500000,
      partnership(boxes, {
        carriedLosses: { passive: 2000, passiveByItem: { ordinaryBusinessLoss: 2000 } },
      }),
    );
    expect(split.value("form-8582", "0.line.3_combined")).toBe(-5000);
    expect(split.value("form-8582", "1.part8.row_1_col_b_unallowed_loss")).toBe(5000);
    expect(split.agi).toBe(500000);
  });
});
