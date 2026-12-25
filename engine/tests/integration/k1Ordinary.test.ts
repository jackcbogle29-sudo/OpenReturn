import { describe, expect, it } from "vitest";
import {
  makeCaPteElectiveCreditFactKey,
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makeTrustK1FactKey,
} from "../../src/facts/index.js";
import type { TaxFactRow } from "../../src/facts/rows.js";
import { box1, factsOf, row, type K1 } from "../helpers/californiaK1Return.js";
import { scenarioHarness } from "../helpers/scenarioHarness.js";
import { bethaminScenario as base } from "../scenarios/synthetic/bethamin/index.js";

/*
 * 2025, joint. Use only the couple's $330,000 in wages, identity and answers.
 * IRS Form 1040 line 16 worksheet B: 24% of (AGI less $31,500, QBI and
 * long-term gain) less $14,306, plus 15% of that gain. Form 8959 adds
 * 0.9% of $80,000 ($90 withheld). Form 8960 adds 3.8% of investment income.
 * FTB Schedule Y: $6,403.94 + 9.3% of (AGI less $11,412 and $145,448),
 * less two $153 exemptions. Withholding $60,090 federal, $21,000 state.
 */
const harness = scenarioHarness(base);
const wages = base.facts
  .filter(({ category }) =>
    ["identity", "wages", "estimated_payments", "health_coverage", "use_tax"].includes(category),
  )
  .map((fact) =>
    fact.key.endsWith("ssn")
      ? { ...fact, value: fact.key.includes("spouse") ? "666-01-0092" : "666-01-0091" }
      : fact,
  );
const common = { carriedLosses: {}, tradesFinancialInstruments: false, capitalContributions: 0 };
function paper(id: string, terms: K1) {
  const rows = factsOf(id, { ...terms, holding: { ...common, ...terms.holding } });
  const { entityName, entityEin } = rows[0].value as { entityName: string; entityEin: string };
  return [
    ...rows,
    row("state_local_tax", makeCaPteElectiveCreditFactKey(id), {
      entityName,
      entityId: entityEin,
      credit: 0,
    }),
  ];
}
const investments = (interest: number) => [
  ...(interest
    ? paper("fund", {
        boxes: [{ box: "5", amount: interest }],
        holding: { californiaInterestAdjustment: 0 },
      })
    : []),
  ...paper("lease", { boxes: [{ box: "2", amount: 4000 }] }),
  ...paper("pipeLP", {
    boxes: box1(1500),
    header: { publiclyTraded: true, finalK1: true },
    holding: { partnershipBasisAtStart: 18500 },
    sold: { gain: 3000, basis: 20000, californiaBasis: 20000 },
  }),
];
function business(amount: number, sCorporation: boolean) {
  const extra = sCorporation
    ? [{ box: "17", code: "V" }]
    : [
        { box: "14", code: "A", amount },
        { box: "20", code: "Z" },
      ];
  return paper("shop", {
    sCorporation,
    boxes: [...box1(amount), ...extra],
    header: {
      ...(!sCorporation ? { partnerType: "general" } : {}),
      section199A: {
        businessName: "Shop",
        qualifiedBusinessIncome: amount,
        w2Wages: 60000,
        qualifiedPropertyUbia: 0,
        specifiedService: false,
      },
    },
    holding: {
      materiallyParticipated: true,
      ...(sCorporation ? { stockAcquiredAs: "original_shareholder" as const } : {}),
    },
  });
}
const trust = (amount: number) => [
  row("k1", makeTrustK1FactKey("willow"), {
    form: "1041",
    entityName: "Willow Trust",
    entityEin: "00-0000006",
    boxes: [{ box: "1", amount }],
  }),
  row("k1", makeK1HoldingFactKey("willow"), { owner: "taxpayer", californiaInterestAdjustment: 0 }),
];

function check(facts: TaxFactRow[], expected: number[], sale = false) {
  const decisions = sale
    ? [
        ...base.decisions.filter(
          (decision) => decision.decisionKey !== "decisions.scope.has_reportable_sales",
        ),
        harness.decision("decisions.scope.has_reportable_sales", true),
        harness.decision(makeForm8949BoxDecisionKey("pipeLP"), "partII.boxF"),
      ]
    : base.decisions;
  const run = harness.evaluate([...wages, ...facts], decisions);
  const us = (id: string) => run.value("form-1040", "line." + id);
  const ca = (id: string) => run.value("form-540", "line." + id);
  const [agi, qbi, tax, california, net, canet] = expected;
  const actual = [
    us("11b"),
    ca("17_ca_agi"),
    us("13a") ?? 0,
    us("24"),
    ca("64_total_tax"),
    net > 0 ? us("34") : us("37"),
    ca("114_total_amount_due"),
  ];
  expect(actual).toEqual([agi, agi, qbi, tax, california, Math.abs(net), -canet]);
  expect(run.pending.pendingFacts).toEqual([]);
  expect(run.pending.pendingDecisions).toEqual([]);
}
const neither = [330000, 0, 58054, 22200, 2036, -1200];
describe("the couple's return before and after a Schedule K-1 changes", () => {
  it("a fund, a rental and all units of a publicly traded partnership sold for a $3,000 long-term gain", () => {
    check(investments(2500), [341000, 0, 60842, 23223, -752, -2223], true);
    check(investments(6500), [345000, 0, 61954, 23595, -1864, -2595], true);
    check(investments(0), [338500, 0, 60147, 22990, -57, -1990], true);
  });
  it("working shareholder, Form 8995 deducts a fifth of the business income", () => {
    check(business(10000, true), [340000, 2000, 59974, 23130, 116, -2130]);
    check(business(20000, true), [350000, 4000, 61894, 24060, -1804, -3060]);
    check([], neither);
  });
  /*
   * Schedule SE lines 4a and 11: wages already cover the Social Security
   * ceiling. 2.9% of $9,235 or $18,470 gives $268 or $536. Half comes
   * off both AGI and QBI. Form 8959 adds a further $83 or $166.
   */
  it("working general partner", () => {
    check(business(10000, false), [339866, 1973, 60299, 23117, -209, -2117]);
    check(business(20000, false), [349732, 3946, 62545, 24035, -2455, -3035]);
    check([], neither);
  });
  it("trust beneficiary, interest in box 1", () => {
    check(trust(10000), [340000, 0, 60834, 23130, -744, -2130]);
    check(trust(20000), [350000, 0, 63614, 24060, -3524, -3060]);
    check([], neither);
  });
});
