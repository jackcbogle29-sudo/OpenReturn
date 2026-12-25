/*
 * Each California form needs the result of the same limits, even when the
 * California K-1 and the federal one agree about that form's own item.
 * ca-565-sched-k1-inst-2025::sec::loss-limitations::b01, ::basis-rules::b01,
 * ca-100s-sched-k1-inst-2025::sec::c-limitations-on-losses-deductions-and-credits::b01,
 * ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01.
 * Start with just the two wages of the made-up couple, 210,000 + 120,000.
 */
import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS,
  makeAtRiskFactKey,
  makePartnershipK1FactKey,
  SECTION_1231_KEYS,
} from "../../../../../src/facts/index.js";
import {
  agis,
  box1,
  californiaAgi,
  factsOf,
  federalAgi,
  gapOn,
  LINE_3,
  lineFiveGap,
  questionsOf,
  side1,
  WORKS,
  type K1,
  type Run,
} from "../../../../helpers/californiaK1Return.js";
import { scenarioHarness } from "../../../../helpers/scenarioHarness.js";
import { bethaminScenario } from "../../../../scenarios/synthetic/bethamin/index.js";

const { row, evaluate } = scenarioHarness(bethaminScenario);
const wages = bethaminScenario.facts.filter(({ category }) =>
  ["identity", "wages", "estimated_payments", "health_coverage", "use_tax"].includes(category),
);
const noEarlierLoss = row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0);
const loss = { boxes: box1(-2_000) };
const rental = { box: "2", amount: 1_000 };
const line7 = "0.line.7_net_section_1231_gain_loss";
const formGap = (run: Run) => gapOn(run, "form-3801", `0.line.${LINE_3}`);

function returns(shop: K1, other?: K1, extra = [noEarlierLoss]) {
  const own = factsOf("Shop", shop);
  const rest = other ? factsOf("Other", other) : [];
  return evaluate([...wages, ...own, ...rest, ...extra]);
}

describe("limits without FTB 3801 (E10)", () => {
  it.each([true, false])(
    "an owner and a rental with one adjustment (S corporation %s)",
    (sCorporation) => {
      /*
       * Federal basis 20,000 + 1,000 covers 21,000. The adjustment cannot
       * simply be added to that amount. Its division by activity is unknown.
       */
      const run = returns({
        sCorporation,
        boxes: [...box1(-60_000), rental],
        adjustment: 50_000,
        holding: {
          ...WORKS,
          activelyParticipated: false,
          stockBasisAtStart: 20_000,
          partnershipBasisAtStart: 20_000,
        },
      });
      expect(federalAgi(run)).toBe(310_000);
      expect(lineFiveGap(run)).toMatch(/Shop Fund.*more than one activity/);
      expect(californiaAgi(run)).toBeUndefined();
    },
  );

  it("does not let an investor use the federal capital loss with less California basis", () => {
    /*
     * 5,000 + 1,000 allows 6,000 federally, but 1,000 + 1,000 would
     * allow only 2,000 in California. Its opening basis is not stated.
     */
    const run = returns(
      {
        boxes: [...box1(5_000), { box: "9a", amount: -20_000 }],
        adjustment: -4_000,
        holding: { partnershipBasisAtStart: 1_000, californiaCapitalGain: -20_000 },
      },
      { boxes: [{ box: "9a", amount: 30_000 }], holding: { californiaCapitalGain: 30_000 } },
    );
    expect(federalAgi(run)).toBe(359_000);
    expect(gapOn(run, "schedule-d-ca", "3.line.11")).toMatch(/Shop Fund.*basis/);
    expect(californiaAgi(run)).toBeUndefined();
  });

  it("uses the extra basis from California's capital gain even with a passive rental", () => {
    /*
     * Federal loss limited to 10,000 + 1,000 + 5,000. California
     * covers all 20,000, leaving 1,000 + 15,000 - 20,000.
     */
    const run = returns({
      boxes: [...box1(-20_000), rental, { box: "9a", amount: 5_000 }],
      holding: { ...WORKS, partnershipBasisAtStart: 10_000, californiaCapitalGain: 15_000 },
    });
    expect(run.files("form-3801")).toBe(false);
    expect(agis(run)).toEqual([320_000, 326_000]);
  });
});

describe("more than one activity (E11, E16, E25)", () => {
  /*
   * ca-3801-inst-2025::sec::b-who-must-file::b01 includes carried losses.
   * ca-565-sched-k1-inst-2025::sec::passive-activity-loss-and-credit-rules::b01
   * requires the calculation for each activity. Don't invent a split.
   */
  const boxes = [...box1(3_000), { box: "2", amount: 500 }];

  it("uses one Part V carry for a limited partner with only passive income (E11)", () => {
    // 2025 FTB 3801 lines 2a and 2c. All 3,500 frees prior losses, leaving 1,500.
    const holding = { partnershipBasisAtStart: 500_000, carriedLosses: { passive: 0 } };
    const run = returns({ boxes, carried: 5_000, holding });
    expect(run.files("form-3801")).toBe(true);
    expect(agis(run)).toEqual([333_500, 330_000]);
    expect(side1(run, "2a_other_passive_net_income")).toBe(3_500);
    expect(side1(run, "2c_other_passive_prior_unallowed_losses")).toBe(5_000);
    expect(side1(run, LINE_3)).toBe(-1_500);
    expect(side1(run, "11_total_losses_allowed")).toBe(3_500);
    expect(run.value("form-3801", "2.part5.total_col_c_prior_unallowed_loss")).toBe(5_000);
    // The credit and other-state questions are independent of this loss.
    expect(questionsOf(run)).toEqual(questionsOf(returns({ boxes, holding })));
    expect(questionsOf(run).some((key) => key.includes("carriedLosses"))).toBe(false);
  });

  it.each([
    { materiallyParticipated: true, activelyParticipated: false },
    {
      materiallyParticipated: false,
      activelyParticipated: true,
      activelyParticipatedWhenLossArose: true,
    },
  ])("requires the split for nonpassive income or different parts of 3801 (%j)", (holding) => {
    const run = returns({ boxes, carried: 5_000, holding });
    expect(formGap(run)).toMatch(/Shop Fund.*carried.*more than one activity/);
    expect(californiaAgi(run)).toBeUndefined();
  });

  it("uses 3,500 of the 5,000 when only one activity can own it", () => {
    const run = returns({ boxes: box1(3_500), carried: 5_000 });
    expect(side1(run, LINE_3)).toBe(-1_500);
    expect(agis(run)).toEqual([333_500, 330_000]);
  });

  it("stops if another loss competes for Part VII's unallowed losses", () => {
    // The share of the other loss differs if $5,000 belongs to box 1 vs. box 2.
    const run = returns({ boxes, carried: 5_000 }, loss);
    expect(formGap(run)).toMatch(/Shop Fund.*carried.*split/i);
    expect(californiaAgi(run)).toBeUndefined();
  });

  it("uses only the loss available when the carry is less than this year's income", () => {
    const run = returns({ boxes, carried: 1_000 });
    expect(side1(run, LINE_3)).toBe(2_500);
    expect(agis(run)).toEqual([333_500, 332_500]);
  });

  it("does not reuse a federal split totaling 300 for a California loss of 5,000", () => {
    const carriedLosses = { passive: 300, passiveByItem: { netRentalRealEstateLoss: 300 } };
    const run = returns({ boxes, carried: 5_000, holding: { carriedLosses } });
    expect(formGap(run)).toMatch(/Shop Fund.*carried.*more than one activity/);
    expect(agis(run)).toEqual([333_200, undefined]);
  });

  it("identifies the activities when another loss requires the worksheet", () => {
    const run = returns({ boxes, adjustment: 400 }, loss);
    expect(formGap(run)).toMatch(/Shop Fund.*column \(c\).*business.*rental/i);
    expect(agis(run)).toEqual([331_500, undefined]);
  });
});

describe("two losses on one K-1 (E12)", () => {
  /*
   * irs-7203-inst-2025::sec::part-iii::b02: 60:10 shares of 20,000
   * are 17,143 and 2,857. California's 10,000 and 10,000 fit in full.
   * ca-540-sched-d-inst-2025::sec::line-9::b01 caps capital loss at 3,000.
   */
  it.each([
    ["7", "californiaCapitalGain", 317_000],
    ["8a", "californiaCapitalGain", 317_000],
    ["9", "californiaSection1231Gain", 310_000],
  ] as const)("recomputes box %s when box 1 changes", (box, field, california) => {
    const run = returns({
      boxes: [...box1(-60_000), { box, amount: -10_000 }],
      adjustment: 50_000,
      sCorporation: true,
      holding: { ...WORKS, stockBasisAtStart: 20_000, [field]: -10_000 },
    });
    if (box === "9") expect(run.value("schedule-d-1", line7)).toBe(-10_000);
    else expect(run.value("schedule-d-ca", "3.line.2.loss")).toBe(10_000);
    expect(agis(run)).toEqual([310_000, california]);
  });
});

it("E13 puts a California-only section 1231 gain on D-1 without asking for a nonexistent box", () => {
  /*
   * ca-565-sched-k1-inst-2025::sec::line-10a-and-line-10b-total-gain-and-total-loss-under-irc-section-1231-other-than-due-to-casualty-or-theft::b01
   * 20,000 + 1,000 + 5,000. The gain goes to D-1 for either activity.
   */
  const run = returns({
    boxes: [...box1(20_000), rental],
    holding: { ...WORKS, californiaSection1231Gain: 5_000 },
  });
  expect(agis(run)).toEqual([351_000, 356_000]);
  expect(run.value("schedule-d-1", line7)).toBe(5_000);
  expect(questionsOf(run).some((key) => key.includes("boxes"))).toBe(false);
});

it("E13 does not guess which activity generated the gain if that choice frees another loss", () => {
  const run = returns(
    {
      boxes: [...box1(20_000), rental],
      holding: { ...WORKS, californiaSection1231Gain: 5_000 },
    },
    loss,
  );
  /*
   * With a business gain only 1,000 of the 2,000 loss clears.
   * With a rental gain the full 2,000 clears.
   */
  expect(formGap(run)).toMatch(/Shop Fund.*section 1231 gain.*business or rental/);
  expect(californiaAgi(run)).toBeUndefined();
});

it("E13 names the missing activity for a California-only loss with no federal box", () => {
  const run = returns({
    boxes: [{ box: "5", amount: 200 }],
    holding: { ...WORKS, californiaInterestAdjustment: 0, californiaSection1231Gain: -500 },
  });
  // A business loss would clear in full. A passive rental loss could be suspended.
  expect(gapOn(run, "schedule-d-1", line7)).toMatch(
    /Shop Fund.*section 1231 loss.*business or rental/,
  );
  expect(californiaAgi(run)).toBeUndefined();
  expect(questionsOf(run).some((key) => key.includes("boxes"))).toBe(false);
});

it("E14 stops instead of deducting 4,000 against only 2,500 of basis", () => {
  const run = returns({
    boxes: [{ box: "9a", amount: -1_000 }],
    holding: {
      ...WORKS,
      partnershipBasisAtStart: 2_500,
      carriedLosses: { basis: { ordinaryBusinessLoss: 1_000 } },
      carriedQualifiedBusinessLoss: 0,
      californiaCapitalGain: -3_000,
    },
  });
  expect(gapOn(run, "schedule-d-ca", "3.line.11")).toMatch(/Shop Fund.*basis/);
  expect(agis(run)).toEqual([328_000, undefined]);
});

/*
 * usc-26-2025::sec::s731::a and ca-100s-sched-k1-inst-2025::sec::line-16d-total-property-distributions-including-cash::b01.
 * California: 1,000 + 98,000 may leave 1,500 of distribution above basis.
 */
it.each([true, false])(
  "E15 identifies the California distribution problem (S corporation %s)",
  (sCorporation) => {
    const distribution = sCorporation ? { box: "16", code: "D" } : { box: "19", code: "A" };
    for (const materiallyParticipated of [true, false]) {
      const run = returns({
        sCorporation,
        boxes: [...box1(100_000), { ...distribution, amount: 100_500 }],
        adjustment: -2_000,
        holding: {
          materiallyParticipated,
          stockBasisAtStart: 1_000,
          partnershipBasisAtStart: 1_000,
        },
      });
      expect(lineFiveGap(run)).toMatch(/Shop Fund.*California.*basis.*distribution/i);
      expect(agis(run)).toEqual([430_000, undefined]);
    }
  },
);

it("E17, E25 do not treat a larger suspended loss as proof of a lower opening basis", () => {
  /*
   * IRC 705(a)(2), 469(b): an earlier loss moved basis when incurred.
   * A different amount allowed later does not change it again.
   */
  const run = returns(
    {
      boxes: box1(-500),
      carried: 1_500,
      holding: { allInvestmentAtRisk: false, carriedLosses: { passive: 500 } },
    },
    undefined,
    [
      row("other", makeAtRiskFactKey(makePartnershipK1FactKey("Shop")), {
        simplified: { adjustedBasisAtStart: 90_000 },
      }),
    ],
  );
  expect(formGap(run)).toMatch(/Shop Fund.*California.*earlier losses/i);
  expect(californiaAgi(run)).toBeUndefined();
});

it("E18 distinguishes a PTP pool's passive limit from the basis limit on D-1", () => {
  /*
   * ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01:
   * only 20 of the 50 is allowed federally. A California loss of 60 is also limited.
   */
  const run = returns({
    boxes: [...box1(20), { box: "10", amount: -50 }],
    header: { publiclyTraded: true },
    holding: { californiaSection1231Gain: -60 },
  });
  expect(gapOn(run, "schedule-d-1", line7)).toMatch(/Shop Fund.*publicly traded.*passive/i);
  expect(californiaAgi(run)).toBeUndefined();
});

const keys = INVESTMENT_INTEREST_KEYS;
const investment = [
  row("investment_income", keys.expensePaid, 1_000),
  row("investment_income", keys.investmentExpenses, 0),
  row("investment_income", keys.disallowedCarryover, 0),
  row("investment_income", keys.caDisallowedCarryover, 0),
];

it.each([
  [-4_000, "0.line.5_investment_expenses"],
  [4_000, "0.line.4b_net_gain_investment_property"],
] as const)(
  "does not copy a trading fund's federal amount of %s onto FTB 3526",
  (amount, field) => {
    /*
     * 4952-1 plus ca-3526-inst-2025::sec::line-5::b01. With column (c)
     * +2,000, the investment loss is 2,000 or the gain is 6,000. An
     * unchanged federal 4,000 does not belong on the California form.
     */
    const run = returns(
      {
        boxes: box1(amount),
        adjustment: 2_000,
        holding: { tradesFinancialInstruments: true },
      },
      undefined,
      investment,
    );
    expect(run.files("form-3526")).toBe(true);
    expect(gapOn(run, "form-3526", field)).toMatch(/Shop Fund.*California.*trad/i);
  },
);

it("names the same basis limit on every California form that needs this K-1", () => {
  /*
   * Federal gain 5,000 + 500 + 1,000 basis covers 6,500 of the 20,000 capital loss.
   * California gains would cover only 2,500 with that opening basis.
   */
  const run = returns(
    {
      boxes: [...box1(5_000), { box: "9a", amount: -20_000 }, { box: "10", amount: 500 }],
      adjustment: -4_000,
      holding: {
        partnershipBasisAtStart: 1_000,
        californiaCapitalGain: -20_000,
        californiaSection1231Gain: 500,
      },
    },
    {
      boxes: [...box1(-2_000), { box: "9a", amount: 30_000 }],
      holding: { californiaCapitalGain: 30_000 },
    },
    [noEarlierLoss, ...investment],
  );
  const reason = /Shop Fund.*California.*basis/;
  expect(formGap(run)).toMatch(reason);
  expect(gapOn(run, "schedule-d-ca", "3.line.11")).toMatch(reason);
  expect(gapOn(run, "schedule-d-1", line7)).toMatch(reason);
  expect(gapOn(run, "form-3526", "0.line.4b_net_gain_investment_property")).toMatch(reason);
  expect(run.value("schedule-ca", "0.line.b5_additions")).toBeUndefined();
  expect(agis(run)).toEqual([357_000, undefined]);
});

it("holds a change to an investment interest deduction for which no California split is available", () => {
  /*
   * Federal basis 0 + 4,000 allows 4,000 of 5,000. California
   * 0 + 6,000 would allow 5,000. Copying the federal 4,000 loses 1,000.
   */
  const run = returns(
    {
      boxes: [...box1(4_000), { box: "13", code: "H", amount: 5_000 }],
      adjustment: 2_000,
      holding: { ...WORKS, partnershipBasisAtStart: 0 },
    },
    undefined,
    investment,
  );
  expect(lineFiveGap(run)).toMatch(/Shop Fund.*California.*investment interest/i);
  expect(gapOn(run, "form-3526", "0.line.1_investment_interest_paid")).toMatch(
    /Shop Fund.*California.*investment interest/i,
  );
  expect(californiaAgi(run)).toBeUndefined();
});

it("uses the same loss on Schedule D (540) and FTB 3526, before the capital loss deduction limit", () => {
  /*
   * ca-3526-inst-2025::sec::line-4b::b01, ::line-4c::b01. The 10,000 loss
   * fits beside 10,000 of business loss for California. 30,000 - 10,000
   * leaves 20,000 on all three lines. Federal loss shares are 60:10.
   */
  const run = returns(
    {
      sCorporation: true,
      boxes: [...box1(-60_000), { box: "8a", amount: -10_000 }],
      adjustment: 50_000,
      holding: { ...WORKS, stockBasisAtStart: 20_000, californiaCapitalGain: -10_000 },
    },
    { boxes: [{ box: "9a", amount: 30_000 }], holding: { californiaCapitalGain: 30_000 } },
    investment,
  );
  expect(run.value("form-3526", "0.line.4b_net_gain_investment_property")).toBe(20_000);
  expect(run.value("form-3526", "0.line.4c_net_capital_gain_investment_property")).toBe(20_000);
  expect(run.value("schedule-d-ca", "3.line.2.gain")).toBe(20_000);
  expect(agis(run)).toEqual([340_000, 340_000]);
});

/*
 * 2025 FTB K-1 (565), lines 8–10b, and K-1 (100S), lines 7–9.
 * The $200 of interest is portfolio income. An investor's section 1231
 * gain frees the other $5,000 loss. An ordinary capital gain does not.
 */
describe.each([false, true])(
  "California-only gains and losses (S corporation %s)",
  (sCorporation) => {
    const interest = { box: sCorporation ? "4" : "5", amount: 200 };
    const basis = sCorporation
      ? { stockBasisAtStart: 500_000 }
      : { partnershipBasisAtStart: 500_000 };
    const other = { boxes: box1(-5_000) };

    it("asks once about California carry on a newly passive gain, never on portfolio income", () => {
      const run = (holding: K1["holding"]) =>
        returns({
          boxes: [interest],
          sCorporation,
          carried: null,
          holding: { ...basis, californiaInterestAdjustment: 0, ...holding },
        });
      const carry = (test: Run) => questionsOf(test).filter((key) => key.startsWith("ca_passive."));
      const business = run({ californiaSection1231Gain: 5_000 });
      expect(carry(business)).toHaveLength(1);
      expect(californiaAgi(business)).toBeUndefined();
      // Missing passive carry cannot hide the elective credit on the same K-1.
      const credit = (test: Run) =>
        questionsOf(test).filter((key) => key.startsWith("ca_pte_elective_credit."));
      expect(credit(business)).toEqual(["ca_pte_elective_credit.Shop"]);
      const portfolio = run({ californiaCapitalGain: 5_000 });
      expect(carry(portfolio)).toEqual([]);
      expect(credit(portfolio)).toEqual([]);
    });

    describe.each([false, true])("material participation %s", (materiallyParticipated) => {
      const holding = { ...basis, materiallyParticipated, californiaInterestAdjustment: 0 };

      it.each([-5_000, 5_000])("treats a capital amount of %i as portfolio income", (amount) => {
        const run = returns(
          {
            sCorporation,
            boxes: [interest],
            holding: { ...holding, californiaCapitalGain: amount },
          },
          amount > 0 ? other : undefined,
        );
        // Joint capital loss limit $3,000. No netting with the unrelated passive loss.
        expect(agis(run)).toEqual([330_200, amount > 0 ? 335_200 : 327_200]);
      });

      it.each([false, true])("stops on a section 1231 loss (printed zero %s)", (zero) => {
        const boxes = zero ? [interest, { box: sCorporation ? "9" : "10", amount: 0 }] : [interest];
        const run = returns({
          sCorporation,
          boxes,
          holding: { ...holding, californiaSection1231Gain: -5_000 },
        });
        expect(agis(run)).toEqual([330_200, undefined]);
        const stop = gapOn(run, "schedule-d-1", line7);
        expect(stop).toMatch(/Shop Fund.*section 1231 loss/i);
        if (!materiallyParticipated) expect(stop).toContain("$5,000");
        expect(questionsOf(run).some((key) => key.includes("boxes"))).toBe(false);
      });

      it("includes the section 1231 gain before limiting the other loss", () => {
        const run = returns(
          {
            sCorporation,
            boxes: [interest],
            holding: { ...holding, californiaSection1231Gain: 5_000 },
          },
          other,
        );
        if (materiallyParticipated) {
          expect(gapOn(run, "schedule-d-1", line7)).toMatch(
            /Shop Fund.*section 1231 gain.*business or rental/i,
          );
          expect(californiaAgi(run)).toBeUndefined();
        } else {
          expect(agis(run)).toEqual([330_200, 330_200]);
          expect(side1(run, LINE_3)).toBe(0);
          expect(run.value("schedule-d-1", line7)).toBe(5_000);
        }
      });
    });
  },
);
