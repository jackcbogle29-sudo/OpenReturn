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
  CA_RETURN_AMOUNT_KEYS,
  caCaliforniaAmountKey,
  K1_CATEGORY,
  makeCaPteElectiveCreditFactKey,
  makeForeignPartnershipK1FactKey,
  makeK1HoldingFactKey,
  makeOtherStateTaxFactKey,
  makePartnershipK1FactKey,
  makeSelfEmployedHealthPlanFactKey,
  makeTrustK1FactKey,
  type K1HoldingFactValue,
} from "../../src/facts/index.js";
import type { TaxFactRow } from "../../src/facts/rows.js";
import { evaluateScenario, outdatedK1Answers, pendingInputs } from "../../src/index.js";
import { decisionRow } from "../helpers/fixtureBuilders.js";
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
