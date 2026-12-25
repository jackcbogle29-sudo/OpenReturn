/*
 * Which answers a change of the K-1s puts out of date (k1Questions/outdated.ts):
 * those that count something of the K-1 that is not what it was, and no others.
 */

import { describe, expect, it } from "vitest";
import {
  BUSINESS_INTEREST_LIMIT_KEY,
  BUSINESS_LOSS_LIMIT_KEYS,
  CA_AMT_CALIFORNIA_KEYS,
  CA_AMT_KEYS,
  CA_BUSINESS_LOSS_LIMIT_KEYS,
  CA_DISREGARDED_ENTITY_CREDIT_KEYS,
  CA_MISC_DEDUCTION_KEYS,
  CA_PAYMENT_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  caCaliforniaAmountKey,
  californiaBasisKeyOf,
  caScheduleCaAdditionKey,
  correctBasisKeyOf,
  GENERAL_BUSINESS_CREDIT_KEYS,
  K1_CATEGORY,
  makeCaPassiveCarryoverKey,
  makeCaPteElectiveCreditFactKey,
  makeForeignPartnershipK1FactKey,
  makeK1BiodieselCreditKey,
  makeK1HoldingFactKey,
  makeOtherStateTaxFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeSelfEmployedHealthPlanFactKey,
  makeTrustK1FactKey,
  type K1HoldingFactValue,
} from "../../src/facts/index.js";
import type { TaxFactRow } from "../../src/facts/rows.js";
import { BOX_TABLES, passThroughEntitiesOnReturn } from "../../src/federal/passThrough/items.js";
import { evaluateScenario, outdatedK1Answers, pendingInputs } from "../../src/index.js";
import { BUSINESS_GAIN_RULES } from "../../src/k1Questions/businessGainRules.js";
import {
  CALIFORNIA_AMT_RULES,
  CALIFORNIA_K1_ANSWERS,
  CALIFORNIA_SALE_BASIS_RULE,
} from "../../src/k1Questions/californiaRules.js";
import { RETURN_RULES } from "../../src/k1Questions/returnRules.js";
import { decisionRow } from "../helpers/fixtureBuilders.js";
import { k1Fact } from "../helpers/k1Settle.js";
import { matScenario } from "../scenarios/synthetic/mat/index.js";

const fact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...matScenario.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});
const state = (key: string, value: unknown) => fact("state_local_tax", key, value);

const partnership = (id: string, ...boxes: { box: string; amount: number; code?: string }[]) =>
  fact(K1_CATEGORY, makePartnershipK1FactKey(id), {
    form: "1065",
    entityName: `${id} LP`,
    entityEin: "00-0008403",
    partnerType: "limited",
    boxes,
  });
const holding = (id: string, value: K1HoldingFactValue) =>
  fact(K1_CATEGORY, makeK1HoldingFactKey(id), value);
const outdated = (before: TaxFactRow[], after: TaxFactRow[], joint = true) =>
  outdatedK1Answers(before, after, { joint });

/*
 * Exercise every declared total and field through the public comparison.
 * The spouse's paper stays on file, so deleting the holding cannot make
 * the test pass. Which fields the rule declares must be the ones withdrawn.
 */
it("every counted answer loses the spouse's share when the return becomes separate", () => {
  const all = [
    ...CALIFORNIA_K1_ANSWERS,
    ...[
      ...RETURN_RULES,
      ...BUSINESS_GAIN_RULES,
      CALIFORNIA_SALE_BASIS_RULE,
      ...CALIFORNIA_AMT_RULES,
    ].flatMap(({ counted }) => counted ?? []),
  ];
  const untested = new Set(all);
  for (const form of ["1065", "8865", "1120-S", "1041"] as const) {
    const boxes = BOX_TABLES[form].map(({ box, code }) => ({
      box,
      code,
      amount: 100,
      ...(box === "11" && code === "A" && form === "1065"
        ? { kind: "ordinary_portfolio" as const }
        : {}),
    }));
    const paper = k1Fact("elm", form, boxes);
    for (const materiallyParticipated of [true, false]) {
      const owner = {
        owner: "spouse" as const,
        materiallyParticipated,
        disposedOfEntirely: true,
        gainOnDisposition: 500,
        dispositionSaleKeys: ["account.fund.trades.elm"],
      };
      const held = holding("elm", owner);
      const [entity] = passThroughEntitiesOnReturn([paper, held], true).entities;
      const k1 = { entity: entity!, holding: owner };
      for (const answer of untested) {
        if (answer.counts(k1).length === 0) continue;
        const keys = answer.keys(k1, []);
        if (!keys.length) continue;
        for (const key of keys) {
          const parts = Object.fromEntries(
            (answer.fields ?? []).map((name) => [name, name === "otherStateTaxes" ? [] : 0]),
          );
          const rows =
            key === held.key
              ? [paper, holding("elm", { ...owner, ...parts })]
              : [paper, held, fact("other", key, answer.fields ? parts : 0)];
          const changes = outdatedK1Answers(rows, rows, { wasJoint: true, joint: false });
          const expected = answer.fields?.map((field) => `${key}.${field}`) ?? [key];
          expect(
            changes.flatMap(({ answers }) => answers),
            key,
          ).toEqual(expect.arrayContaining(expected));
        }
        untested.delete(answer);
      }
    }
  }
  expect([...untested]).toEqual([]);
});

/* The mat couple, moved to California. */
const evaluate = (facts: TaxFactRow[]) =>
  evaluateScenario({
    filing: { id: "k1-outdated", taxYear: matScenario.taxYear },
    facts: [...facts, ...matScenario.facts],
    decisions: [
      ["decisions.scope.must_file_ca_540", true],
      ["decisions.scope.ca_residency", "full_year"],
    ]
      .map(([key, value]) =>
        decisionRow({
          userId: matScenario.userId,
          taxYear: matScenario.taxYear,
          key: key as string,
          decision: value,
          rationale: "test",
        }),
      )
      .concat(matScenario.decisions),
  });

const NEW_YORK = makeOtherStateTaxFactKey("ny");
const NEW_YORK_TAX = {
  state: "NY",
  taxPaid: 900,
  otherStateAdjustedGrossIncome: 15000,
  items: [{ description: "Birch LP", californiaAmount: 15000, otherStateAmount: 15000 }],
  groupNonresidentReturn: true,
};

describe("the tax that another state took", () => {
  const birch = partnership("birch", { box: "1", amount: 15000 });
  const cedar = partnership("cedar", { box: "1", amount: 40000 });
  const paid = state(NEW_YORK, NEW_YORK_TAX);

  it("loses its amounts with a K-1 that has business income, and the return asks for them", () => {
    const [taken, ...others] = outdated([birch, paid], [cedar, birch, paid]);
    expect(others).toEqual([]);
    expect(taken).toEqual({
      category: "state_local_tax",
      key: NEW_YORK,
      value: { state: "NY", groupNonresidentReturn: true },
      answers: ["taxPaid", "otherStateAdjustedGrossIncome", "items"].map(
        (field) => `${NEW_YORK}.${field}`,
      ),
    });
    const waiting = (tax: TaxFactRow) => JSON.stringify(pendingInputs(evaluate([tax])));
    expect(waiting(paid)).not.toContain(NEW_YORK);
    expect(waiting(state(NEW_YORK, taken!.value))).toContain(NEW_YORK);
  });

  it("goes out of date with a K-1 taken off, and not with one that has interest alone", () => {
    const off = { ...birch, value: null };
    expect(outdated([birch, paid], [off, paid]).map(({ key }) => key)).toEqual([NEW_YORK]);
    const interest = partnership("elm", { box: "5", amount: 700 });
    expect(outdated([birch, paid], [interest, birch, paid])).toEqual([]);
  });
});

describe("answers about the business income of a K-1", () => {
  const birch = partnership("birch", { box: "1", amount: 15000 });
  const CREDIT = makeCaPteElectiveCreditFactKey("birch");
  const given = [
    state(CREDIT, { entityName: "Birch LP", entityId: "00-0008403", credit: 100 }),
    fact("estimated_payments", CA_RETURN_AMOUNT_KEYS.withholding592B, 500),
    state(NEW_YORK, NEW_YORK_TAX),
    state(caCaliforniaAmountKey("b5"), 15000),
  ];

  it("stay when the owner tells the loss carried from last year; column E counts it", () => {
    const told = holding("birch", { carriedLosses: { basis: { ordinaryBusinessLoss: 3000 } } });
    expect(outdated([birch, ...given], [told, birch, ...given]).map(({ key }) => key)).toEqual([
      caCaliforniaAmountKey("b5"),
    ]);
  });

  it("stay when a separate return leaves the K-1 to the spouse", () => {
    const cedar = partnership("cedar", { box: "1", amount: 40000 });
    const hers = holding("cedar", { owner: "spouse" });
    const [before, after] = [
      [birch, ...given],
      [cedar, hers, birch, ...given],
    ];
    expect(outdated(before, after, false)).toEqual([]);
    expect(outdated(before, after, true).length).toBeGreaterThan(0);
  });
});

it("the sales and income of all businesses go out of date with another partnership, and not with a trust", () => {
  const birch = partnership("birch", { box: "1", amount: 15000 });
  const given = [
    fact("other", CA_AMT_KEYS.amtiExclusion, {
      aggregateGrossReceipts: 400_000,
      businessTaxableIncome: 15000,
    }),
    state(CA_AMT_CALIFORNIA_KEYS.amtiExclusionBusinessIncome, 15000),
  ];
  const interest = partnership("elm", { box: "5", amount: 700 });
  expect(outdated([birch, ...given], [interest, birch, ...given]).map(({ key }) => key)).toEqual(
    given.map(({ key }) => key),
  );
  const trust = fact(K1_CATEGORY, makeTrustK1FactKey("oak"), {
    form: "1041",
    entityName: "Oak Trust",
    entityEin: "00-0008404",
    boxes: [{ box: "7", amount: 700 }],
  });
  expect(outdated([birch, ...given], [trust, birch, ...given])).toEqual([]);
});

it("a health plan goes with the partnership that it was set up under, or with its wrong form", () => {
  const boxes = [{ box: "13", code: "M", amount: 900 }];
  const birch = partnership("birch", ...boxes);
  const planUnder = (id: string) =>
    fact("health_coverage", makeSelfEmployedHealthPlanFactKey(id), {
      description: "Birch LP",
      establishedUnder: { kind: "partnership", factKey: makePartnershipK1FactKey(id) },
      healthPremiums: 900,
    });
  const [plan, other] = [planUnder("birch"), planUnder("cedar")];
  const off = { ...birch, value: null };
  const right = fact(K1_CATEGORY, makeForeignPartnershipK1FactKey("birch"), {
    ...(birch.value as object),
    form: "8865",
  });
  for (const after of [
    [off, plan, other],
    [right, off, plan, other],
    [partnership("birch", { box: "13", code: "M", amount: 1000 }), plan, other],
  ]) {
    expect(outdated([birch, plan, other], after)).toMatchObject([{ key: plan.key, value: null }]);
  }
  const amended = partnership("birch", ...boxes, { box: "5", amount: 40 });
  expect(outdated([birch, plan, other], [amended, plan, other])).toEqual([]);
});

it("a K-1 read as the wrong form keeps the answers that the right form does not change", () => {
  const boxes = [{ box: "1", amount: 15000 }];
  const wrong = partnership("birch", ...boxes);
  const answers = holding("birch", { californiaScheduleEAdjustment: 400 });
  const given = [answers, state(caCaliforniaAmountKey("b5"), 15000)];
  const underForm = (form: string, key: string) => {
    const right = fact(K1_CATEGORY, key, { ...(wrong.value as object), form });
    return outdated([wrong, ...given], [right, { ...wrong, value: null }, ...given]);
  };
  expect(underForm("8865", makeForeignPartnershipK1FactKey("birch"))).toEqual([]);
  /* Box 1 of a trust's K-1 is interest. */
  expect(underForm("1041", makeTrustK1FactKey("birch")).map(({ key }) => key)).toEqual([
    answers.key,
    caCaliforniaAmountKey("b5"),
  ]);
});

describe("the limit on business interest", () => {
  const answers = { averageAnnualGrossReceipts: 40e6, taxShelter: false };
  const limit = (more: object) =>
    fact("other", BUSINESS_INTEREST_LIMIT_KEY, { ...answers, ...more });
  const birch = partnership("birch", { box: "13", code: "K", amount: 900 });
  const given = limit({ passThroughsSubjectToLimit: true });

  it("asks of a new K-1 only what counts it", () => {
    const rental = partnership("cedar", { box: "2", amount: 40000 });
    expect(outdated([birch, given], [rental, birch, given])).toMatchObject([{ value: answers }]);
    const [taken] = outdated(
      [birch, given],
      [partnership("elm", { box: "13", code: "K", amount: 50 }), birch, given],
    );
    expect(taken!.value).toEqual({ taxShelter: false });
  });

  it("keeps the answers when the same K-1 is read again", () => {
    expect(outdated([birch, given], [{ ...birch, id: "again" }, given])).toEqual([]);
  });
});

describe("the part of a gain that is a business's", () => {
  const shop = (gain: number, wages = 1000) =>
    partnership("shop", { box: "1", amount: wages }, { box: "9a", amount: gain });
  const GOODWILL = { materiallyParticipated: true, businessCapitalGain: 90000 };

  it("goes with the gain that it is a part of, and stays with another box", () => {
    const given = holding("shop", GOODWILL);
    expect(outdated([shop(90000), given], [shop(40000), given])).toMatchObject([
      { key: given.key, value: { materiallyParticipated: true } },
    ]);
    expect(outdated([shop(90000), given], [shop(90000, 7000), given])).toEqual([]);
  });

  /* Form 461 reads a stated total in place of everything a K-1 or its owner says (461/businessGain.ts). */
  it("takes the total for Form 461 back with whatever the total stands for", () => {
    const total = fact("other", BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain, 0);
    const works = holding("shop", { materiallyParticipated: true });
    const before = [works, shop(90000), total];
    const keysAfter = (...changes: TaxFactRow[]) => {
      const kept = before.filter(({ key }) => changes.every((change) => change.key !== key));
      return outdated(before, [...changes, ...kept]).map(({ key }) => key);
    };
    expect(keysAfter(holding("shop", GOODWILL))).toEqual([total.key]);
    expect(keysAfter(holding("shop", { tradesFinancialInstruments: true }))).toEqual([total.key]);
    expect(keysAfter(partnership("mill", { box: "10", amount: 90000 }))).toEqual([total.key]);
    expect(keysAfter(holding("shop", { ...GOODWILL, businessCapitalGain: 0 }))).toEqual([]);
    expect(keysAfter(partnership("elm", { box: "5", amount: 700 }))).toEqual([]);
  });

  it("takes California's total back with a California amount too", () => {
    const total = fact("other", CA_BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain, 95000);
    const [was, is] = [95000, 40000].map((californiaCapitalGain) =>
      holding("shop", { ...GOODWILL, californiaCapitalGain }),
    );
    expect(outdated([was!, shop(90000), total], [is!, shop(90000), total])).toMatchObject([
      { key: total.key, value: null },
    ]);
  });
});

it("a null as the newest fact of a key leaves the return as it was without it", () => {
  const K1 = partnership("birch", { box: "5", amount: 700 });
  const interest = (facts: TaxFactRow[]) => {
    const form = evaluate(facts).forms.get("form-1040");
    return form?.fields.find(({ fieldId }) => fieldId === "form-1040.line.2b")?.result;
  };
  const none = interest([]);
  expect(interest([K1])).not.toEqual(none);
  expect(interest([{ ...K1, value: null }, K1])).toEqual(none);
});

describe("answers when a K-1 changes or leaves", () => {
  const birch = partnership("birch", { box: "1", amount: -1000 });
  const key = birch.key;
  const sale = "account.broker.trades.birch";
  const california = fact("capital_gains", californiaBasisKeyOf(sale), 497200);
  const prior = (amount: number) => fact("rental", makeCaPassiveCarryoverKey(key), amount);
  const sold = (adjustment: number) =>
    holding("birch", {
      californiaScheduleEAdjustment: adjustment,
      carriedLosses: { passive: 8000 },
      dispositionSaleKeys: [sale],
      disposedOfEntirely: true,
      gainOnDisposition: 6000,
    });
  const trade = (costBasis: number) =>
    fact("investment_income", sale, { costBasis, proceeds: 505000 });

  it("withdraws a broker basis when unlinking a spouse's sale on a separate return", () => {
    const linked = holding("birch", { owner: "spouse", dispositionSaleKeys: [sale] });
    const unlinked = holding("birch", { owner: "spouse" });
    const adjustment = fact("capital_gains", correctBasisKeyOf(sale), 20000);
    const facts = [birch, trade(45000), adjustment];
    expect(outdated([...facts, linked], [...facts, unlinked], false)).toMatchObject([
      { key: adjustment.key, value: null },
    ]);
    expect(outdated([...facts, linked], [...facts, linked], false)).toEqual([]);
  });

  /*
   * E6, E25. 500,000 less 1,000, plus 200 for the year, less 2,000 if California
   * counted that much more loss earlier. Change any one input without touching the rest.
   */
  it.each([
    [2000, 10000, 499000],
    [200, 4000, 499000],
    [200, 10000, 498999],
  ])(
    "reopens sale basis after column (c) %i, California loss %i, federal basis %i",
    (adjustment, loss, basis) => {
      const rows = (adj: number, carry: number, federal: number) => [
        birch,
        sold(adj),
        prior(carry),
        trade(federal),
        california,
      ];
      const before = rows(200, 10000, 499000);
      expect(outdated(before, before)).toEqual([]);
      expect(outdated(before, rows(adjustment, loss, basis))).toMatchObject([
        { key: california.key, value: null },
      ]);
    },
  );

  it("keeps answers through row splits, but reopens columns C and E for changed exempt interest", () => {
    const paper = (...amounts: number[]) =>
      partnership("birch", ...amounts.map((amount) => ({ box: "18", code: "A", amount })));
    const given = [
      holding("birch", { californiaTaxExemptInterestAdjustment: 700 }),
      state(caScheduleCaAdditionKey("2b"), 1200),
      state(caCaliforniaAmountKey("2b"), 1700),
    ];
    const before = [paper(1000), ...given];
    expect(outdated(before, [paper(999, 1), ...given])).toEqual([]);
    expect(outdated(before, [paper(999), ...given]).map((answer) => answer.key)).toEqual(
      given.map((row) => row.key),
    );
  });

  it("only the arrival or departure of an S corporation or trust changes whose estimated payments to total", () => {
    const payment = fact("estimated_payments", CA_PAYMENT_KEYS.k1EstimatedTax, 3000);
    const corporation = (amount: number) =>
      fact("k1", makeSCorporationK1FactKey("acme"), {
        form: "1120-S",
        entityName: "Acme",
        entityEin: "00-0008407",
        boxes: [{ box: "16", code: "D", amount }],
      });
    const before = [corporation(1000), payment];
    expect(outdated(before, [corporation(1500), payment])).toEqual([]);
    expect(outdated(before, [payment])).toMatchObject([{ key: payment.key, value: null }]);
    expect(outdated([birch, payment], [payment])).toEqual([]);
  });

  it("removes only the former key's Form 8990 carryforward and its own facts, even with the same entity id", () => {
    const other = { k1Key: makePartnershipK1FactKey("cedar"), amount: 30 };
    const limit = fact("other", BUSINESS_INTEREST_LIMIT_KEY, {
      taxShelter: false,
      partnershipCarryforwards: [{ k1Key: key, amount: 20 }, other],
    });
    const answers = [
      prior(12000),
      fact("other", GENERAL_BUSINESS_CREDIT_KEYS.k1Research(key), {
        attributableTaxableIncome: 20000,
      }),
      fact("k1", makeK1BiodieselCreditKey(key), { safCredit: 0 }),
      fact("foreign", "foreign_partnership.birch", { k1Key: key }),
      fact("k1", "k1.property_distribution.birch", { k1Key: key }),
      fact("other", "inconsistent_treatment.birch", { k1Key: key }),
    ];
    const corrected = fact("k1", makeForeignPartnershipK1FactKey("birch"), {
      ...(birch.value as object),
      form: "8865",
    });
    const keep = [limit, ...answers, fact("other", "unrelated", { k1Key: other.k1Key })];
    for (const after of [keep, [corrected, ...keep]]) {
      const removed = outdated([birch, ...keep], after);
      expect(removed).toMatchObject([
        { key: limit.key, value: { taxShelter: false, partnershipCarryforwards: [other] } },
        ...answers.map(({ key }) => ({ key, value: null })),
      ]);
    }
  });

  it("reopens Form 8960 line 9b with changed net income, and California fees only with changed portfolio expenses", () => {
    const fund = (amount: number) =>
      partnership("birch", { box: "5", amount }, { box: "13", code: "AE", amount: 40000 });
    const fees = fact("other", CA_MISC_DEDUCTION_KEYS.investmentFees, 42000);
    const tax = state("state_local_tax.allocable_to_investment_income", 1200);
    const before = [fund(50000), tax, fees];
    expect(outdated(before, [fund(30000), tax, fees])).toMatchObject([{ key: tax.key }]);
    expect(outdated(before, [tax, fees])).toMatchObject([{ key: tax.key }, { key: fees.key }]);
  });

  it("asks again for the tax with and without the LLC when federal or California income changes", () => {
    const tax = state(CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome, [
      { entityName: "Elm LLC", taxOnIncome: 930 },
    ]);
    const paper = (amount: number) => partnership("elm", { box: "1", amount });
    const adjusted = (amount: number) => holding("elm", { californiaScheduleEAdjustment: amount });
    const before = [paper(10000), adjusted(0), tax];
    expect(outdated(before, before)).toEqual([]);
    const separate = { wasJoint: true, joint: false };
    expect(outdatedK1Answers(before, before, separate)).toMatchObject([
      { key: tax.key, value: null },
    ]);
    expect(outdatedK1Answers([tax], [tax], separate)).toEqual([]);
    for (const after of [
      [paper(5000), adjusted(0), tax],
      [paper(10000), adjusted(-1000), tax],
      [tax],
    ]) {
      expect(outdated(before, after)).toContainEqual(
        expect.objectContaining({ key: tax.key, value: null }),
      );
    }
  });
});
