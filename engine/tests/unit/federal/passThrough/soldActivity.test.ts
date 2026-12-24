/*
 * An interest sold at a gain whose K-1 has nothing in boxes 1 to 3. The gain is from
 * the partnership's activities all the same (cfr-26-2025::sec::s1.469-2t::e-3-ii-A),
 * and passive when the activity is, so it frees other passive losses. Single,
 * Florida; made-up entities. Every amount was worked by hand, in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeTradeFactKey,
  NET_INVESTMENT_INCOME_KEYS,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import { evaluateK1s, limitedPartner, LP_HOLDING_KEY, ownRental, row } from "./k1Return.js";

const harness = scenarioHarness(base);
const SALE_KEY = makeTradeFactKey("private", "interest");
const DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("interest"), "partII.boxF"),
];

/* Basis 9,800 and 200 of interest: sold for 40,000, a gain of 30,000. */
const soldFund = (answers: K1HoldingFactValue = {}): TaxFactRow[] => [
  ...limitedPartner(
    [{ box: "5", amount: 200 }],
    {
      disposedOfEntirely: true,
      gainOnDisposition: 30000,
      dispositionSaleKeys: [SALE_KEY],
      partnershipBasisAtStart: 9800,
      ...answers,
    },
    { finalK1: true },
  ),
  row("investment_income", SALE_KEY, {
    tradeId: "interest",
    description: "Interest in the fund",
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: 40000,
    costBasis: 10000,
    noShareCount: true,
  }),
];

function evaluate(wages: number, ...facts: TaxFactRow[][]) {
  const run = evaluateK1s(facts.flat(), DECISIONS, wages);
  const open = k1OpenQuestions({ ...run.result, pendingFacts: run.pending.pendingFacts });
  return {
    ...run,
    agi: run.value("form-1040", "line.11a"),
    asked: open.flatMap(({ questions }) => questions.flatMap(({ fields }) => fields)),
  };
}

describe("the tax on net investment income of such a sale", () => {
  const LINE_8 = "0.line.8";
  const ADJUSTMENT = NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment;
  const unanswered = { materiallyParticipated: undefined };

  it("asks what the entity did, and then whether the owner worked in it", () => {
    const run = evaluate(400000, soldFund(unanswered));
    expect(run.missingOf("form-8960")).toContain(LP_HOLDING_KEY);
    expect(run.asked).toContain("soldActivity");
    expect(run.value("form-8960", LINE_8)).toBeUndefined();

    const business = { ...unanswered, soldActivity: "business" } as const;
    const asked = evaluate(400000, soldFund(business));
    expect(asked.missingOf("form-8960")).toContain(LP_HOLDING_KEY);
    expect(asked.asked).toContain("materiallyParticipated");

    const works = evaluate(400000, soldFund({ ...business, materiallyParticipated: true }));
    expect(works.missingOf("form-8960")).toEqual([ADJUSTMENT]);
  });

  it("takes all of it from investments, a rental or a business that the owner did not work in", () => {
    const passive = { soldActivity: "business", materiallyParticipated: false } as const;
    for (const answers of [
      { ...unanswered, soldActivity: "investments" } as const,
      { ...unanswered, soldActivity: "rental_real_estate" } as const,
      passive,
    ]) {
      const run = evaluate(400000, soldFund(answers));
      expect(run.missingOf("form-8960")).toEqual([]);
      // 200 of interest and the 30,000.
      expect(run.value("form-8960", LINE_8)).toBe(30200);
    }
  });

  it("asks of a loss too: it would come off other investment income", () => {
    const loss = soldFund({ ...unanswered, gainOnDisposition: -4000 }).map((fact) =>
      fact.key === SALE_KEY
        ? { ...fact, value: { ...(fact.value as object), proceeds: 6000 } }
        : fact,
    );
    const run = evaluate(400000, loss);
    expect(run.asked).toContain("soldActivity");
    expect(run.missingOf("form-8960")).toContain(LP_HOLDING_KEY);
  });
});

describe("a gain on an interest whose K-1 has nothing in boxes 1 to 3", () => {
  it("asks what the entity did, while the return has a passive loss", () => {
    const run = evaluate(110000, ownRental(20000), soldFund());
    expect(run.pending.pendingFacts).toContain(LP_HOLDING_KEY);
    expect(run.asked).toContain("soldActivity");
    expect(run.agi).toBeUndefined();
    // Nothing to free: nothing to ask. 110,000 + 200 + 30,000.
    const alone = evaluate(110000, soldFund());
    expect(alone.asked).not.toContain("soldActivity");
    expect(alone.agi).toBe(140200);
  });

  it("frees the rental's loss when the business or the rental was passive", () => {
    // 30,000 of passive income covers the 20,000: 110,000 + 200 + 30,000 - 20,000.
    const business = { soldActivity: "business", materiallyParticipated: false } as const;
    const run = evaluate(110000, ownRental(20000), soldFund(business));
    expect(run.agi).toBe(120200);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(10000);
    const rental = {
      soldActivity: "rental_real_estate",
      realEstateProfessional: false,
      activelyParticipated: false,
    } as const;
    expect(evaluate(110000, ownRental(20000), soldFund(rental)).agi).toBe(120200);
  });

  it("frees nothing when it was investments, or a business the owner worked in", () => {
    // Line 6 = 110,000 + 200 + 30,000; half of 150,000 less that is 4,900 of allowance.
    const works = { soldActivity: "business", materiallyParticipated: true } as const;
    for (const answers of [{ soldActivity: "investments" } as const, works]) {
      const run = evaluate(110000, ownRental(20000), soldFund(answers));
      expect(run.value("form-8582", "0.line.6_modified_agi")).toBe(140200);
      expect(run.agi).toBe(135300);
    }
  });

  it("frees another K-1's loss", () => {
    const other = [
      row("k1", makePartnershipK1FactKey("other"), {
        form: "1065",
        entityName: "Fernhill Shops LP",
        entityEin: "00-0008209",
        partnerType: "limited",
        boxes: [{ box: "1", amount: -40000 }],
      }),
      row("k1", makeK1HoldingFactKey("other"), {
        owner: "taxpayer",
        materiallyParticipated: false,
        allInvestmentAtRisk: true,
        partnershipBasisAtStart: 90000,
      }),
    ];
    // 30,000 of the 40,000 is allowed: 400,000 + 200 + 30,000 - 30,000.
    const run = evaluate(
      400000,
      other,
      soldFund({ soldActivity: "business", materiallyParticipated: false }),
    );
    expect(run.agi).toBe(400200);
    expect(evaluate(400000, other, soldFund()).asked).toContain("soldActivity");
  });
});
