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
  SECTION_1231_KEYS,
} from "../../../../../src/facts/index.js";
import { passThroughEntitiesOnReturn } from "../../../../../src/federal/passThrough/items.js";
import { californiaK1s } from "../../../../../src/state/ca/3801/californiaK1s.js";
import {
  agis,
  box1,
  CALIFORNIA,
  californiaAgi,
  factsOf,
  FEDERAL,
  LINE_3,
  lineFiveGap,
  questionsOf,
  row,
  side1,
  withK1s,
  worksheetRow,
  type K1,
  type Run,
} from "../../../../helpers/californiaK1Return.js";

const LINE_2A = "2a_other_passive_net_income";
const LINE_2B = "2b_other_passive_net_loss";
const LINE_2C = "2c_other_passive_prior_unallowed_losses";
const LINE_11 = "11_total_losses_allowed";
const worksheet = (run: Run, line: number, column: string) =>
  run.value("form-3801", `1.adjustment_worksheet.schedule_e_row${line}_${column}`);
const ADJUSTMENT = "1.adjustment_worksheet.2e_schedule_e_california_adjustment";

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
    expect(worksheetRow(run, 1)).toEqual([-3_000, -3_000]);
    expect(worksheetRow(run, 2)).toEqual([3_000, 3_000]);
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
    expect(agis(run)).toEqual([FEDERAL, CALIFORNIA + 1_000]);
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
    expect(agis(run)).toEqual([FEDERAL, CALIFORNIA + 2_000]);
  });

  /* b-who-must-file::b01. The 4,000 is held back. */
  it("a loss that only California has files the form", () => {
    const run = withK1s({ Income: { boxes: box1(1_000), adjustment: -5_000 } });
    expect(run.files("form-8582")).toBe(false);
    expect(side1(run, LINE_3)).toBe(-4_000);
    expect(agis(run)).toEqual([FEDERAL + 1_000, CALIFORNIA]);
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
      [row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0)],
    );
    expect([LINE_2A, LINE_2B, LINE_3].map((line) => side1(run, line))).toEqual([9_500, 9_000, 500]);
    expect(worksheetRow(run, 1)).toEqual([-9_000, -9_000]);
    expect(agis(run)).toEqual([FEDERAL, CALIFORNIA + 500]);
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
    expect(worksheetRow(run, 1)).toEqual([-6_500, -5_000]);
    expect(agis(run)).toEqual([FEDERAL - 5_000, CALIFORNIA - 6_500]);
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
    expect(worksheetRow(run, 2)).toEqual([20_700, 20_000]);
    expect(agis(run)).toEqual([FEDERAL + 20_000, CALIFORNIA + 20_700]);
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
    expect(worksheetRow(run, 1)).toEqual([2_000, 4_500]);
    expect(agis(run)).toEqual([FEDERAL + 4_500, CALIFORNIA + 2_000]);
  });

  /* ::b01 item 3: an overall loss "is disallowed and carried to the next year"; another K-1's income does not free it. */
  it("a loss is held back on both returns", () => {
    const run = withK1s({
      Units: units(-6_000, { adjustment: -1_000 }),
      Income: { boxes: box1(3_000) },
    });
    expect(side1(run, LINE_3)).toBe(3_000);
    expect(agis(run)).toEqual([FEDERAL + 3_000, CALIFORNIA + 3_000]);
  });
});

/*
 * Units in two accounts, one account sold. Federal: -1,500 - 6,000 + 14,000 - 200 is a net
 * gain, so every loss counts. California: -1,000 - 10,000 + 10,000 - 200 is a loss with
 * units left, so the losses count up to California's own gain of 10,000, not the federal one.
 */
it("a publicly traded partnership's sale counts in its pool with California's gain", () => {
  const header = { publiclyTraded: true };
  const run = withK1s({
    UnitsA: {
      boxes: box1(-1_500),
      adjustment: 500,
      carried: 10_000,
      header,
      holding: { carriedLosses: { passive: 6_000 } },
      sold: { gain: 14_000, basis: 88_500, californiaBasis: 92_500 },
    },
    UnitsB: { boxes: box1(-200), header },
  });
  expect(agis(run)).toEqual([FEDERAL + 6_300, CALIFORNIA]);
});

const CARRIED = makeCaPassiveCarryoverKey(makePartnershipK1FactKey("Income"));

describe("what the form asks for", () => {
  it("asks for California's carried loss of a passive K-1 with income, and line 5 waits", () => {
    const run = withK1s({ Income: { boxes: box1(6_000), adjustment: -500, carried: null } });
    expect(run.missingOf("schedule-ca")).toContain(CARRIED);
    expect(californiaAgi(run)).toBeUndefined();
    expect(questionsOf(run)).toContain(CARRIED);
  });

  /* The user can state the loss, not whether a form files: the facts decide that. */
  it("asks for the open answers and not for the decision to file", () => {
    const { pending, files } = withK1s({ Income: { boxes: box1(6_000), carried: null } });
    expect(files("form-3801")).toBeUndefined();
    expect(pending.pendingFacts).toContain(CARRIED);
    expect(pending.pendingDecisions).toEqual([]);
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

describe("a decision that FTB 3801 does not file", () => {
  const no = { "decisions.scope.must_file_3801": false };
  const decided = (k1s: Record<string, K1>) => withK1s(k1s, [], no);

  it("is a gap on line 5 when a passive loss needs the form for a California amount", () => {
    const run = decided({ Loss: { boxes: box1(-10_000), adjustment: 2_000 } });
    expect(lineFiveGap(run)).toMatch(/K-1.*FTB 3801 is not filed/);
    expect(californiaAgi(run)).toBeUndefined();
    // Another K-1's loss needs it too.
    const beside = {
      Loss: { boxes: box1(-10_000) },
      Income: { boxes: box1(3_000), adjustment: 1 },
    };
    expect(lineFiveGap(decided(beside))).toMatch(/FTB 3801 is not filed/);
  });

  it("changes nothing with the same amounts, or with income alone", () => {
    expect(agis(decided({ Loss: { boxes: box1(-10_000) } }))).toEqual([FEDERAL, CALIFORNIA]);
    const income = decided({ Income: { boxes: box1(6_000), adjustment: -500 } });
    expect(agis(income)).toEqual([FEDERAL + 6_000, CALIFORNIA + 5_500]);
  });

  it("does not end the question about the carried loss", () => {
    const run = decided({ Income: { boxes: box1(5_000), adjustment: -300, carried: null } });
    expect(questionsOf(run)).toContain(CARRIED);
    expect(californiaAgi(run)).toBeUndefined();
  });
});

/* Without a whole return: what the K-1s give the form, on a return above every special allowance. */
function figuresOf(k1: K1) {
  const facts = factsOf("Hard", k1);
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
    // The federal loss fits in the basis, and California's larger one does not.
    const larger = { boxes: box1(-4_000), adjustment: -3_000, holding: tight };
    expect(figuresOf(larger).gap).toMatch(/California's own basis/);
    // Neither fits.
    const both = { boxes: box1(-8_000), adjustment: 500, holding: tight };
    expect(figuresOf(both).gap).toMatch(/California's own basis/);
    const earlier = { carriedLosses: { basis: { ordinaryBusinessLoss: 2_000 } } };
    const later = { boxes: box1(-1_000), adjustment: 100, holding: earlier };
    expect(figuresOf(later).gap).toMatch(/California's own basis/);
  });

  it("a section 1231 loss of California alone", () => {
    const gain = [
      { box: "2", amount: -9_000 },
      { box: "10", amount: 100 },
    ];
    const holding = { californiaSection1231Gain: -50 };
    expect(figuresOf({ boxes: gain, holding }).gap).toMatch(/section 1231 loss/);
  });
});
