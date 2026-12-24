/*
 * FTB 3801 with Schedules K-1, in California amounts. The base is tcb-ca-005 (single,
 * no Schedule E). Every expected amount is worked by hand
 * from the instructions: a passive K-1 goes in Part V at "the California amount from
 * your Schedule K-1 (565, 568, or 100S), column (d)"
 * (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01),
 * and Schedule CA line 5 takes column (c) less column (d) of the adjustment
 * worksheet (ca-3801-inst-2025::sec::individuals::b01).
 */

import { describe, expect, it } from "vitest";
import {
  makeCaPassiveCarryoverKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTradeFactKey,
  SECTION_1231_KEYS,
  type K1Box,
  type K1HoldingFactValue,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { passThroughEntitiesOnReturn } from "../../../../../src/federal/passThrough/items.js";
import { k1OpenQuestions } from "../../../../../src/index.js";
import { californiaK1s } from "../../../../../src/state/ca/3801/californiaK1s.js";
import { scenarioHarness } from "../../../../helpers/scenarioHarness.js";
import { tcbCa005Scenario as base } from "../../../../scenarios/tcb-ca-005/index.js";

const harness = scenarioHarness(base);
/* The base return's own income, which no K-1 changes. */
const FEDERAL = 264_765;
const CALIFORNIA = 247_884;

interface K1 {
  boxes: K1Box[];
  /* Column (c) of the California K-1. */
  adjustment?: number;
  /* California's loss carried from 2024; null leaves the question open. */
  carried?: number | null;
  holding?: Partial<K1HoldingFactValue>;
  header?: object;
  sCorporation?: boolean;
}

const box1 = (amount: number): K1Box[] => [{ box: "1", amount }];
const k1KeyOf = (id: string, { sCorporation }: K1) =>
  sCorporation ? makeSCorporationK1FactKey(id) : makePartnershipK1FactKey(id);

function factsOf(id: string, k1: K1): TaxFactRow[] {
  const { boxes, adjustment = 0, carried = 0, holding, header, sCorporation } = k1;
  const key = k1KeyOf(id, k1);
  return [
    harness.row("k1", key, {
      ...(sCorporation
        ? { form: "1120-S", sharesAtStart: 100, sharesAtEnd: 100 }
        : { form: "1065", partnerType: "limited" }),
      entityName: `${id} Fund`,
      entityEin: `00-000${id.length}065`,
      boxes,
      ...header,
    }),
    harness.row("k1", makeK1HoldingFactKey(id), {
      owner: "taxpayer",
      materiallyParticipated: false,
      realEstateProfessional: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      ...(sCorporation ? { stockBasisAtStart: 90_000 } : { partnershipBasisAtStart: 90_000 }),
      californiaScheduleEAdjustment: adjustment,
      ...holding,
    }),
    ...(carried === null ? [] : [harness.row("rental", makeCaPassiveCarryoverKey(key), carried)]),
  ];
}

const withK1s = (k1s: Record<string, K1>, extra: TaxFactRow[] = []) =>
  harness.evaluate([
    ...base.facts,
    ...Object.entries(k1s).flatMap(([id, k1]) => factsOf(id, k1)),
    ...extra,
  ]);
type Run = ReturnType<typeof withK1s>;

const side1 = (run: Run, line: string) => run.value("form-3801", `0.line.${line}`);
const LINE_2A = "2a_other_passive_net_income";
const LINE_2B = "2b_other_passive_net_loss";
const LINE_2C = "2c_other_passive_prior_unallowed_losses";
const LINE_3 = "3_total_passive_income_or_loss";
const LINE_11 = "11_total_losses_allowed";
const worksheet = (run: Run, row: number, column: string) =>
  run.value("form-3801", `1.adjustment_worksheet.schedule_e_row${row}_${column}`);
const COL_C = "california_amount_col_c";
const COL_D = "federal_amount_col_d";
const ADJUSTMENT = "1.adjustment_worksheet.2e_schedule_e_california_adjustment";
const federalAgi = (run: Run) => run.value("form-1040", "line.11b");
const californiaAgi = (run: Run) => run.value("form-540", "line.17_ca_agi");

describe("passive K-1s on Parts IV to VIII", () => {
  /* Federal: 3,000 of the 10,000 is allowed. California: 3,000 of the 8,000. */
  it("each return allows a loss up to its own passive income", () => {
    const run = withK1s({
      Loss: { boxes: box1(-10_000), adjustment: 2_000 },
      Income: { boxes: box1(3_000), sCorporation: true },
    });
    expect([LINE_2A, LINE_2B, LINE_3, LINE_11].map((line) => side1(run, line))).toEqual([
      3_000, 8_000, -5_000, 3_000,
    ]);
    expect(run.value("form-3801", "2.part7.row1_col_c_unallowed_loss")).toBe(5_000);
    expect(run.value("form-3801", "2.part8.row1_form_or_schedule")).toBe("Sch E, line 28A");
    expect([worksheet(run, 1, COL_C), worksheet(run, 1, COL_D)]).toEqual([-3_000, -3_000]);
    expect([worksheet(run, 2, COL_C), worksheet(run, 2, COL_D)]).toEqual([3_000, 3_000]);
    // The owner of a passive interest is told to "skip Step 1".
    expect(
      run.value("form-3801", "1.passive_worksheet.row1_activity_description_col_a"),
    ).toBeUndefined();
    expect(run.value("form-3801", ADJUSTMENT)).toBe(0);
    expect(californiaAgi(run)).toBe(CALIFORNIA);
  });

  /* 9,000 of income: federal 9,000 of the 10,000 is allowed, and California has 1,000 left over. */
  it("California income that is left after its smaller loss is an addition", () => {
    const run = withK1s({
      Loss: { boxes: box1(-10_000), adjustment: 2_000 },
      Income: { boxes: box1(9_000) },
    });
    expect(side1(run, LINE_3)).toBe(1_000);
    expect(run.value("schedule-ca", "0.line.b5_additions")).toBe(1_000);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL, CALIFORNIA + 1_000]);
  });

  /* b-who-must-file::b01: "losses (including prior year unallowed losses)". Federal 6,000; California 6,000 less 4,000. */
  it("a loss that only California carried files the form", () => {
    const run = withK1s({ Income: { boxes: box1(6_000), carried: 4_000 } });
    expect(run.files("form-8582")).toBe(false);
    expect([LINE_2A, LINE_2C, LINE_3].map((line) => side1(run, line))).toEqual([
      6_000, 4_000, 2_000,
    ]);
    expect(run.value("schedule-ca", "0.line.b5_subtractions")).toBe(4_000);
    expect(californiaAgi(run)).toBe(CALIFORNIA + 2_000);
  });

  /* California takes no bonus depreciation: a federal loss of 10,000 is income of 2,000 there. */
  it("California income where the federal K-1 has a loss", () => {
    const run = withK1s({ Loss: { boxes: box1(-10_000), adjustment: 12_000 } });
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL, CALIFORNIA + 2_000]);
  });

  it("income on both returns files nothing, and column (c) goes on line 5", () => {
    const run = withK1s({ Income: { boxes: box1(6_000), adjustment: -500 } });
    expect(run.files("form-3801")).toBe(false);
    expect(californiaAgi(run)).toBe(CALIFORNIA + 5_500);
  });

  /*
   * A fund's rental: box 2 −9,000 and a section 1231 gain of 9,000, 9,500 for California.
   * Schedule D-1 takes the gain, and it frees the loss (b-special-rules::b07).
   */
  it("a section 1231 gain frees the loss and stays off the worksheet", () => {
    const run = withK1s(
      {
        Rental: {
          boxes: [
            { box: "2", amount: -9_000 },
            { box: "10", amount: 9_000 },
          ],
          holding: { californiaSection1231Gain: 9_500 },
        },
      },
      [harness.row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0)],
    );
    expect([LINE_2A, LINE_2B, LINE_3].map((line) => side1(run, line))).toEqual([9_500, 9_000, 500]);
    expect([worksheet(run, 1, COL_C), worksheet(run, 1, COL_D)]).toEqual([-9_000, -9_000]);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL, CALIFORNIA + 500]);
  });

  /* Sold at no gain: federal releases 2,000 and 3,000, California 2,500 and 4,000. */
  it("a sale of the interest releases California's own losses", () => {
    const run = withK1s({
      Sold: {
        boxes: box1(-2_000),
        adjustment: -500,
        carried: 4_000,
        holding: {
          disposedOfEntirely: true,
          gainOnDisposition: 0,
          carriedLosses: { passive: 3_000 },
        },
      },
    });
    expect(side1(run, LINE_3)).toBeUndefined();
    expect([worksheet(run, 1, COL_C), worksheet(run, 1, COL_D)]).toEqual([-6_500, -5_000]);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL - 5_000, CALIFORNIA - 6_500]);
  });
});

describe("a K-1 that is not passive, next to one that is", () => {
  /* Step 4: "include nonpassive activity amounts" (step-4-figuring-the-california-adjustment::b02). */
  it("is on the adjustment worksheet with its column (c)", () => {
    const run = withK1s({
      Loss: { boxes: box1(-1_000) },
      Worked: {
        boxes: box1(20_000),
        adjustment: 700,
        carried: null,
        holding: { materiallyParticipated: true },
      },
    });
    expect(side1(run, LINE_3)).toBe(-1_000);
    expect(worksheet(run, 2, "passive_or_nonpassive_col_b")).toBe("Nonpassive");
    expect([worksheet(run, 2, COL_C), worksheet(run, 2, COL_D)]).toEqual([20_700, 20_000]);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL + 20_000, CALIFORNIA + 20_700]);
  });
});

describe("publicly traded partnerships, each alone", () => {
  const units = (amount: number, more: Omit<K1, "boxes">): K1 => ({
    boxes: box1(amount),
    header: { publiclyTraded: true },
    ...more,
  });

  /* passive-activity-loss-rules-for-partners-in-ptps::b04, with an ordinary loss: 8,000 − 3,500 = 4,500; 7,000 − 5,000 = 2,000. */
  it("the example of the instructions: a net gain of 2,000 against 4,500", () => {
    const run = withK1s({
      Units: units(8_000, {
        adjustment: -1_000,
        carried: 5_000,
        holding: { carriedLosses: { passive: 3_500 } },
      }),
    });
    expect(side1(run, LINE_3)).toBeUndefined();
    expect(worksheet(run, 1, "activity_description_col_a")).toBe("From PTP: Units Fund");
    expect(worksheet(run, 1, "passive_or_nonpassive_col_b")).toBe("Nonpassive");
    expect([worksheet(run, 1, COL_C), worksheet(run, 1, COL_D)]).toEqual([2_000, 4_500]);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL + 4_500, CALIFORNIA + 2_000]);
  });

  /* ::b01 item 3: an overall loss "is disallowed and carried to the next year"; another K-1's income does not free it. */
  it("a loss is held back on both returns", () => {
    const run = withK1s({
      Units: units(-6_000, { adjustment: -1_000 }),
      Income: { boxes: box1(3_000) },
    });
    expect(side1(run, LINE_3)).toBe(3_000);
    expect([federalAgi(run), californiaAgi(run)]).toEqual([FEDERAL + 3_000, CALIFORNIA + 3_000]);
  });
});

describe("what the form asks for", () => {
  const CARRIED = makeCaPassiveCarryoverKey(makePartnershipK1FactKey("Income"));

  it("asks for California's carried loss of a passive K-1 with income, and line 5 waits", () => {
    const run = withK1s({ Income: { boxes: box1(6_000), adjustment: -500, carried: null } });
    expect(run.missingOf("schedule-ca")).toContain(CARRIED);
    expect(californiaAgi(run)).toBeUndefined();
    expect(questionsOf(run)).toContain(CARRIED);
  });

  /* The federal loss is held back, so nothing asks where the income is from until California has income. */
  it("asks what only the California amounts need", () => {
    const run = withK1s({
      Loss: {
        boxes: box1(-10_000),
        adjustment: 12_000,
        holding: { netIncomeSource: undefined },
      },
    });
    expect(questionsOf(run)).toContain(`${makeK1HoldingFactKey("Loss")} netIncomeSource`);
    expect(californiaAgi(run)).toBeUndefined();
  });

  /* A California loss from federal income needs the limits that come first (c-coordination-with-other-limitations::b01). */
  it("asks for the basis and the at-risk answer when only California has a loss", () => {
    const run = withK1s({
      Income: {
        boxes: box1(1_000),
        adjustment: -5_000,
        holding: { partnershipBasisAtStart: undefined, allInvestmentAtRisk: undefined },
      },
    });
    const holding = makeK1HoldingFactKey("Income");
    expect(questionsOf(run)).toEqual(
      expect.arrayContaining([`${holding} partnershipBasisAtStart`]),
    );
    expect(californiaAgi(run)).toBeUndefined();
  });
});

/* Without a whole return: what the K-1s give the form, on a return above every special allowance. */
function figuresOf(k1: K1, extra: TaxFactRow[] = []) {
  const facts = [...factsOf("Hard", k1), ...extra];
  return californiaK1s(facts, passThroughEntitiesOnReturn(facts, false).entities, {
    filingStatus: "single",
    modifiedAgiFloor: 400_000,
    passiveRentals: { part4: [], part5: [], waitingKeys: [] },
  });
}

describe("what the form cannot take is a gap that names the K-1", () => {
  const boxes = [
    { box: "1", amount: -4_000 },
    { box: "2", amount: 1_000 },
  ];

  it("one adjustment or one carried loss for two activities, but not a 0", () => {
    expect(figuresOf({ boxes, adjustment: 300 }).gap).toMatch(
      /Hard Fund.* on FTB 3801: .*more than one activity on Schedule E/,
    );
    expect(figuresOf({ boxes, carried: 300 }).gap).toMatch(/more than one activity/);
    const { gap, activities } = figuresOf({ boxes });
    expect(gap).toBeUndefined();
    expect(activities.map(({ californiaNet }) => californiaNet)).toEqual([-4_000, 1_000]);
  });

  /* c-coordination-with-other-limitations::b01: basis and at-risk come before this form. */
  it("a passive loss above the basis, and one that the basis held back earlier", () => {
    const tight = { partnershipBasisAtStart: 5_000 };
    expect(figuresOf({ boxes: box1(-8_000), holding: tight }).gap).toMatch(
      /California's own basis/,
    );
    // The federal loss fits in the basis, and California's larger one does not.
    const larger = { boxes: box1(-4_000), adjustment: -3_000, holding: tight };
    expect(figuresOf(larger).gap).toMatch(/California's own basis/);
    const earlier = { carriedLosses: { basis: { ordinaryBusinessLoss: 2_000 } } };
    expect(figuresOf({ boxes: box1(-1_000), holding: earlier }).gap).toMatch(
      /California's own basis/,
    );
  });

  it("a section 1231 loss of California alone", () => {
    const gain = [
      { box: "2", amount: -9_000 },
      { box: "10", amount: 100 },
    ];
    const holding = { californiaSection1231Gain: -50 };
    expect(figuresOf({ boxes: gain, holding }).gap).toMatch(/section 1231 loss/);
  });

  /* The basis at the sale is 90,000 and this year's income or loss. */
  const soldFor = (amount: number, gain: number, more: Partial<K1>) => {
    const sale = makeTradeFactKey("apex", "hard");
    const costBasis = 90_000 + amount;
    const trade = { tradeId: "hard", dateAcquired: "05/01/2018", dateSold: "11/14/2025" };
    const holding = {
      disposedOfEntirely: true,
      gainOnDisposition: gain,
      dispositionSaleKeys: [sale],
    };
    return figuresOf({ boxes: box1(amount), holding, ...more }, [
      harness.row("investment_income", sale, { ...trade, proceeds: costBasis + gain, costBasis }),
    ]);
  };

  it("a sale at an overall gain", () => {
    expect(soldFor(5_000, 2_000, { carried: 1_000 }).gap).toMatch(/sold at an overall gain/);
  });

  it("not a sale at an overall loss, whose basis is the federal one", () => {
    const { gap, waitingKeys, activities } = soldFor(-5_000, 1_000, { adjustment: -800 });
    expect([gap, waitingKeys]).toEqual([undefined, []]);
    expect(activities).toMatchObject([{ californiaNet: -5_800, federalNet: -5_000 }]);
  });
});

/* The questions about the K-1s that the return waits for, by field, or by key for a fact of its own. */
function questionsOf(run: Run): string[] {
  const { filingInfo, facts, forms } = run.result;
  const { pendingFacts } = run.pending;
  return k1OpenQuestions({ filingInfo, facts, pendingFacts, forms })
    .flatMap(({ questions }) => questions)
    .map(({ factKey, fields }) =>
      fields[0] === "whole_fact" ? factKey : `${factKey} ${fields.join()}`,
    );
}
