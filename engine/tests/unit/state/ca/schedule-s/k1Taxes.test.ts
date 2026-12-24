/*
 * Schedule S with the tax that the entities of the K-1s paid to other states: one
 * schedule for each state, which adds every entity's part
 * (ca-540-sched-s-inst-2025::sec::specific-line-instructions::b01,
 * ::g-pass-through-entities::b01). The K-1s are on tcb-ca-005's return.
 */

import { describe, expect, it } from "vitest";
import {
  makeOtherStateTaxFactKey,
  type OtherStateTaxFactValue,
  type PaidByEntity,
} from "../../../../../src/facts/index.js";
import { resolveFilingInfo } from "../../../../../src/filingInfo.js";
import { copyLines } from "../../../../../src/state/ca/schedule-s/returnAmounts.js";
import { box1, factsOf, row, withK1s, type K1 } from "../../../../helpers/californiaK1Return.js";
import { tcbCa005Scenario as base } from "../../../../scenarios/tcb-ca-005/index.js";

const owner = (income: number, ...otherStateTaxes: PaidByEntity[]): K1 => ({
  boxes: box1(income),
  holding: { otherStateTaxes },
});
const NY = { state: "NY", taxPaid: 3900, incomeTaxed: 60_000 };
const BIRCH = owner(60_000, NY);
const CEDAR = owner(40_000, { state: "NY", taxPaid: 2600, incomeTaxed: 40_000 });

const OWN_KEY = makeOtherStateTaxFactKey("ny");
const ownReturn = (value: Partial<OtherStateTaxFactValue>) =>
  row("state_local_tax", OWN_KEY, {
    state: "NY",
    taxPaid: 1000,
    otherStateAdjustedGrossIncome: 25_000,
    items: [{ description: "Wages", californiaAmount: 20_000, otherStateAmount: 20_000 }],
    ...value,
  });

/* The schedules of the return, without its other lines. */
function schedules(
  k1s: Record<string, K1>,
  extra: ReturnType<typeof row>[] = [],
  status = "single",
) {
  const STATUS = "decisions.scope.filing_status";
  const info = resolveFilingInfo({
    facts: [...base.facts, ...Object.entries(k1s).flatMap((k1) => factsOf(...k1)), ...extra],
    decisions: [
      ...base.decisions.filter(({ decisionKey }) => decisionKey !== STATUS),
      { decisionKey: STATUS, decision: status },
    ],
  });
  const credits = info.otherStateCredits ?? [];
  return { credits, missing: info.missingInputs?.["schedule-s"] };
}
const states = (...given: Parameters<typeof schedules>) =>
  schedules(...given).credits.map(({ state, taxPaid }) => [state, taxPaid]);

describe("the tax that K-1 entities paid to other states", () => {
  it("adds two partnerships in one state on one Schedule S", { timeout: 60_000 }, () => {
    const run = withK1s({ birch: BIRCH, cedar: CEDAR });
    const lines = [
      "0.line.1_total_double_taxed_income_col_b",
      "0.line.7_tax_paid_to_other_state",
      "0.line.9_other_state_adjusted_gross_income",
      "0.line.10_other_state_income_ratio",
      "0.part1.row2_income_item_description_col_a",
    ].map((id) => run.value("schedule-s", id));
    expect(lines).toEqual([100_000, 6500, 100_000, "1.0000", "cedar Fund income"]);
  });

  it("gives each state its own schedule, and leaves out one that California allows no credit for", () => {
    const texas = { state: "TX", taxPaid: 50, incomeTaxed: 900 };
    const oregon = { state: "OR", taxPaid: 70, incomeTaxed: 800 };
    expect(states({ birch: owner(60_000, NY, texas, oregon) })).toEqual([["NY", 3900]]);
    const group = owner(60_000, NY, { ...oregon, groupNonresidentReturn: true });
    expect(states({ group })).toEqual([
      ["NY", 3900],
      ["OR", 70],
    ]);
    expect(states({ birch: owner(60_000) })).toEqual([]);
  });

  it("adds the owner's own return to the state, and waits for its amounts", () => {
    const { credits } = schedules({ birch: BIRCH }, [ownReturn({})]);
    expect(credits).toMatchObject([
      {
        taxPaid: 4900,
        otherStateAdjustedGrossIncome: 85_000,
        items: [{ californiaAmount: 20_000 }, { californiaAmount: 60_000 }],
      },
    ]);
    const waiting = schedules({ birch: BIRCH }, [ownReturn({ taxPaid: undefined })]);
    expect(waiting.credits).toMatchObject([{ taxPaid: undefined }]);
    expect(waiting.missing).toEqual([OWN_KEY]);
  });

  it("counts the part of the income that California taxes in column (b)", () => {
    const { credits } = schedules({ birch: owner(60_000, { ...NY, californiaIncome: 45_000 }) });
    expect(credits[0]?.items).toMatchObject([
      { californiaAmount: 45_000, otherStateAmount: 60_000 },
    ]);
  });

  /* California income of 100,000 here and 300,000 on the spouse's return: a quarter of the joint return's 1,000. */
  it("shares the tax of a joint return there, and not the entity's", () => {
    const separate = "married_filing_separately";
    const joint = ownReturn({ jointOtherStateReturn: true, spouseCaliforniaIncome: 300_000 });
    const { credits, missing } = schedules({ birch: BIRCH }, [joint], separate);
    const amounts: Record<string, number> = {
      "form-540.line.35_total_tax_after_credits": 9000,
      "form-540.line.17_ca_agi": 100_000,
    };
    const info = { mustFile: { "form-540": { value: true } } } as never;
    expect(copyLines((id) => amounts[id], info, credits[0]!)).toMatchObject({ line7: 4150 });
    expect(missing).toEqual([]);
    expect(schedules({ birch: BIRCH }, [], separate).missing).toEqual([]);
  });
});
