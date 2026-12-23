/*
 * The passive stage on one K-1: where its rental goes on Form 8582, what a
 * carried loss belongs to, and how an interest that ended releases its losses
 * (passThrough/passiveActivity.ts, passive.ts).
 */

import { describe, expect, it } from "vitest";
import {
  SPOUSE_KEYS,
  type K1Box,
  type K1FactValue,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import type { PassiveActivity } from "../../../../src/federal/8582/activities.js";
import { form8582K1Activities } from "../../../../src/federal/passThrough/form8582Rows.js";
import {
  itemsOf,
  priorYearItemsOf,
  type PassThroughEntity,
} from "../../../../src/federal/passThrough/items.js";
import type { LimitContext, StageOutcome } from "../../../../src/federal/passThrough/limits.js";
import { passiveLimit } from "../../../../src/federal/passThrough/passive.js";

/* Wages show modified AGI past $150,000, so no special allowance. */
const CONTEXT: LimitContext = {
  filingStatus: "single",
  otherBusinessLosses: { scheduleCLosses: 0, rentalLosses: 0, unknownKeys: [] },
  passiveRentals: { part4: [], part5: [], waitingKeys: [] },
  modifiedAgiFloor: 400000,
};

const PASSIVE: K1HoldingFactValue = {
  materiallyParticipated: false,
  realEstateProfessional: false,
  activelyParticipated: false,
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 90000,
  stockBasisAtStart: 90000,
};

function entityOf(
  form: "1065" | "1120-S",
  boxes: K1Box[],
  answers: K1HoldingFactValue = {},
  extra: Partial<K1FactValue> = {},
): PassThroughEntity {
  const partnership = form === "1065";
  const key = partnership ? "k1.partnership.sedge" : "k1.s_corporation.sedge";
  const holding = { ...PASSIVE, ...answers };
  const k1 = {
    form,
    entityName: partnership ? "Sedge Hollow LLC" : "Sedge Hollow, Inc.",
    entityEin: "00-0008205",
    ...(partnership ? { partnerType: "general" } : { sharesAtStart: 100, sharesAtEnd: 100 }),
    boxes,
    ...extra,
  } as K1FactValue;
  return {
    key,
    holdingKey: "k1.holding.sedge",
    form,
    name: k1.entityName,
    ein: k1.entityEin,
    k1,
    holding,
    items: itemsOf(key, k1),
    priorYearItems: priorYearItemsOf(key, holding, form),
  };
}

const stage = (entity: PassThroughEntity, context = CONTEXT): StageOutcome | undefined =>
  passiveLimit([{ entity, items: entity.items }], context).get(entity.key);

/* The allowed and the carried amounts, or what stopped the K-1. */
function result(outcome: StageOutcome | undefined) {
  if (outcome?.kind === "waiting") return outcome.factKeys;
  if (outcome?.kind === "unsupported") return outcome.reason;
  const amounts = (items: ReadonlyArray<{ amount?: number }> = []) =>
    items.map((item) => item.amount);
  return [amounts(outcome?.allowed), amounts(outcome?.carried)];
}

/* Its Form 8582 rows: the part, and columns (a) to (c). */
const rowsOf = (entity: PassThroughEntity, context = CONTEXT) =>
  (form8582K1Activities([entity], context)?.rows ?? []).map((row: PassiveActivity) => [
    row.part,
    row.netIncome,
    row.netLoss,
    row.priorUnallowedLoss,
  ]);

const RENTAL_LOSS = [{ box: "2", amount: -3000 }];
const active = { activelyParticipated: true };

describe("a K-1's rental real estate on Form 8582", () => {
  it("is in Part IV with active participation, else in Part V", () => {
    expect(rowsOf(entityOf("1065", RENTAL_LOSS, active))).toEqual([["part4", 0, 3000, 0]]);
    expect(rowsOf(entityOf("1065", RENTAL_LOSS))).toEqual([["part5", 0, 3000, 0]]);
    expect(rowsOf(entityOf("1120-S", RENTAL_LOSS, active))).toEqual([["part4", 0, 3000, 0]]);
  });

  /* Item G: "limited partner or other LLC member". Only the first is shut out (usc-26-2025::sec::s469::i-6 (C)). */
  it("asks an owner who may be an LLC member only where a special allowance is left", () => {
    const limited = (boxes: K1Box[], activelyParticipated?: boolean) =>
      entityOf("1065", boxes, { activelyParticipated }, { partnerType: "limited" });
    const low = { ...CONTEXT, modifiedAgiFloor: 110000 };
    expect(rowsOf(limited(RENTAL_LOSS))).toEqual([["part5", 0, 3000, 0]]);
    expect(result(stage(limited(RENTAL_LOSS), low))).toEqual(["k1.holding.sedge"]);
    expect(rowsOf(limited([{ box: "2", amount: 3000 }]), low)).toEqual([["part5", 3000, 0, 0]]);
    expect(rowsOf(limited(RENTAL_LOSS, false), low)).toEqual([["part5", 0, 3000, 0]]);
    expect(rowsOf(limited(RENTAL_LOSS, true), low)).toEqual([["part4", 0, 3000, 0]]);
  });

  it("is in Part V on a separate return of spouses who lived together, and asks", () => {
    const separate = { ...CONTEXT, filingStatus: "married_filing_separately" as const };
    const entity = entityOf("1065", RENTAL_LOSS, active);
    expect(result(stage(entity, separate))).toEqual([SPOUSE_KEYS.livedApartAllYear]);
    const together = { ...separate, livedApartFromSpouseAllYear: false };
    expect(rowsOf(entity, together)).toEqual([["part5", 0, 3000, 0]]);
    const apart = { ...separate, livedApartFromSpouseAllYear: true };
    expect(rowsOf(entity, apart)).toEqual([["part4", 0, 3000, 0]]);
  });

  it("puts a carried loss in Part IV only with active participation in the year it arose", () => {
    const carried = { ...active, carriedLosses: { passive: 4000 } };
    expect(result(stage(entityOf("1065", RENTAL_LOSS, carried)))).toEqual(["k1.holding.sedge"]);
    const then = (activelyParticipatedWhenLossArose: boolean) =>
      entityOf("1065", RENTAL_LOSS, { ...carried, activelyParticipatedWhenLossArose });
    expect(rowsOf(then(true))).toEqual([["part4", 0, 3000, 4000]]);
    expect(rowsOf(then(false))).toEqual([
      ["part4", 0, 3000, 0],
      ["part5", 0, 0, 4000],
    ]);
    // No passive income: this year's 3,000 and the carried 4,000 both carry.
    expect(result(stage(then(false)))).toEqual([[], [-3000, -4000]]);
  });

  /* Line 5 is 150,000, and 75,000 on a separate return ("married filing separately"). */
  it("is limited only where the facts show no special allowance", () => {
    const entity = entityOf("1065", RENTAL_LOSS, active);
    const at = (modifiedAgiFloor: number | undefined, more: Partial<LimitContext> = {}) =>
      stage(entity, { ...CONTEXT, modifiedAgiFloor, ...more })?.kind;
    expect([at(undefined), at(149999), at(150000)]).toEqual([
      "unsupported",
      "unsupported",
      "applied",
    ]);
    const apart = {
      filingStatus: "married_filing_separately",
      livedApartFromSpouseAllYear: true,
    } as const;
    expect([at(74999, apart), at(75000, apart)]).toEqual(["unsupported", "applied"]);
  });
});

describe("a K-1 with a business and a rental", () => {
  const boxes = [
    { box: "1", amount: 6000 },
    { box: "2", amount: -8000 },
  ];

  it("frees its rental's loss with its business's income", () => {
    expect(result(stage(entityOf("1065", boxes)))).toEqual([[6000, -6000], [-2000]]);
  });

  it("waits while a carried loss does not say whose it is, or does not add up", () => {
    const carried = (carriedLosses: K1HoldingFactValue["carriedLosses"]) =>
      result(stage(entityOf("1065", boxes, { carriedLosses })));
    expect(carried({ passive: 1000 })).toEqual(["k1.holding.sedge"]);
    expect(carried({ passive: 1000, passiveByItem: { ordinaryBusinessLoss: 900 } })).toEqual([
      "k1.holding.sedge",
    ]);
    // The business has 5,000 left: the rental gets it, and 3,000 carries.
    expect(carried({ passive: 1000, passiveByItem: { ordinaryBusinessLoss: 1000 } })).toEqual([
      [6000, -1000, -5000],
      [-3000],
    ]);
  });

  it("asks whose the carried loss is with nothing in boxes 1 to 3 this year", () => {
    const interest = [{ box: "5", amount: 100 }];
    const quiet = (answers: K1HoldingFactValue) =>
      result(stage(entityOf("1065", interest, answers)));
    expect(quiet({ carriedLosses: { passive: 1000 } })).toEqual(["k1.holding.sedge"]);
    const split = { passive: 1000, passiveByItem: { otherNetRentalLoss: 1000 } };
    expect(quiet({ carriedLosses: split })).toEqual([[100], [-1000]]);
    // A business the owner works in now: a former passive activity.
    const former = { materiallyParticipated: true, carriedLosses: { passive: 1000 } };
    expect(quiet(former)).toContain("former passive activity");
  });

  it("is a gap when the interest is sold at a gain: the K-1 does not split it", () => {
    const sold = { disposedOfEntirely: true, gainOnDisposition: 500 };
    expect(result(stage(entityOf("1065", boxes, sold)))).toContain("does not say how much to each");
  });
});

describe("an S corporation shareholder whose stock is all gone", () => {
  const LOSS = [{ box: "1", amount: -7000 }];
  const gone = { finalK1: true } as Partial<K1FactValue>;
  const shareholder = (answers: K1HoldingFactValue) =>
    result(stage(entityOf("1120-S", LOSS, answers, gone)));

  it("waits for how it ended, and for the gain on a sale", () => {
    expect(shareholder({})).toEqual(["k1.holding.sedge"]);
    expect(shareholder({ disposedOfEntirely: true })).toEqual(["k1.holding.sedge"]);
  });

  it("releases every loss on a sale at an overall loss", () => {
    const sold = { disposedOfEntirely: true, gainOnDisposition: 1000 };
    expect(shareholder({ ...sold, carriedLosses: { passive: 2000 } })).toEqual([
      [-7000, -2000],
      [],
    ]);
  });

  it("is a gap with no gain or loss: a gift or a transfer to a spouse releases nothing", () => {
    expect(shareholder({ disposedOfEntirely: true, gainOnDisposition: 0 })).toContain("a gift");
    expect(shareholder({ disposedOfEntirely: true, disposedToSpouse: true })).toContain("a gift");
  });
});
