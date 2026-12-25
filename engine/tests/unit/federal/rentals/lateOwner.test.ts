/*
 * A rental sold in the year an owner died, with losses carried from earlier
 * years: the theodrin return (tests/scenarios/synthetic/theodrin), which
 * carries $20,000 federal and California. "The decedent's losses are allowed
 * only to the extent they exceed the amount by which the transferee's basis in
 * the passive activity has been increased"
 * (irs-pub-925-2025::sec::licensing-of-intangible-property::b06).
 */

import { describe, expect, it } from "vitest";
import {
  DATE_OF_DEATH_KEYS,
  INHERITED,
  makeCaPassiveCarryoverKey,
  makeRentalFactKey,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { lateOwnersOf } from "../../../../src/federal/rentals/lateOwner.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { theodrinScenario as base } from "../../../scenarios/synthetic/theodrin/index.js";

const RENTAL = base.facts.find(({ key }) => key.startsWith("rental.property."))!.key;

interface Case {
  sale?: Partial<BusinessPropertySaleFactValue>;
  federal?: number;
  california?: number;
  /* More facts on the return. */
  more?: Array<[category: string, key: string, value: unknown]>;
}

/* The return with the sale's facts changed and these losses carried. */
function linesOf({ sale = {}, federal = 20_000, california = 20_000, more = [] }: Case) {
  const changed = ({ key, value }: TaxFactRow): unknown => {
    if (key.startsWith("business_property_sale.san-joaquin"))
      return { ...(value as object), ...sale };
    if (key === RENTAL) return { ...(value as object), priorYearUnallowedLoss: federal };
    return key === makeCaPassiveCarryoverKey(RENTAL) ? california : value;
  };
  const scenario = evaluateScenario({
    filing: { id: base.name, taxYear: base.taxYear },
    facts: [
      ...base.facts.map((fact) => ({ ...fact, value: changed(fact) })),
      ...more.map(([category, key, value]) => ({
        ...base.facts[0]!,
        id: key,
        category,
        key,
        value,
      })),
    ],
    decisions: base.decisions,
    authEmail: null,
  });
  const { forms } = scenario;
  const results = [...forms.values()].flatMap(({ fields }) => fields);
  const amount = (fieldId: string) => {
    const result = results.find((field) => field.fieldId === fieldId)?.result;
    return result?.ok ? result.value : undefined;
  };
  return {
    federalAgi: amount("form-1040.line.11a"),
    californiaAgi: amount("form-540.line.17_ca_agi"),
    pending: pendingInputs(scenario).pendingFacts,
    reasons: new Set(
      results.flatMap(({ result }) => (!result.ok && result.unsupported ? [result.reason] : [])),
    ),
  };
}

/* 200,000 of wages, the 344,000 gain and the 5,000 loss of 2025, less the losses carried. */
const agi = (carried: number) => 200_000 + 344_000 - 5_000 - carried;
const diedOn = (ownerDiedOn: string) => ({ ownerDiedOn });

describe("a rental sold in the year an owner died", () => {
  it.each<[string, Partial<BusinessPropertySaleFactValue>]>([
    ["owned with a spouse who died", diedOn("2025-02-01")],
    ["inherited this year", { ...diedOn("2025-02-01"), dateAcquired: INHERITED }],
    ["inherited, with no date of the death", { dateAcquired: INHERITED }],
  ])("%s: the losses carried are not figured", (_, sale) => {
    const { federalAgi, californiaAgi, reasons } = linesOf({ sale });
    expect(federalAgi).toBeUndefined();
    expect(californiaAgi).toBeUndefined();
    expect([...reasons]).toContainEqual(expect.stringContaining("469(g)(2)"));
  });

  it("no losses carried: the sale is figured", () => {
    const sold = linesOf({ sale: diedOn("2025-02-01"), federal: 0, california: 0 });
    expect(sold).toMatchObject({ federalAgi: agi(0), californiaAgi: agi(0) });
  });

  it("an earlier death is in last year's Form 8582 already", () => {
    const sale = { ...diedOn("2024-12-31"), dateAcquired: INHERITED };
    expect(linesOf({ sale })).toMatchObject({
      federalAgi: agi(20_000),
      californiaAgi: agi(20_000),
    });
  });

  it("losses carried for California alone: only its amounts are not figured", () => {
    const { federalAgi, californiaAgi, reasons } = linesOf({
      sale: diedOn("2025-02-01"),
      federal: 0,
    });
    expect(federalAgi).toBe(agi(0));
    expect(californiaAgi).toBeUndefined();
    expect([...reasons]).toContainEqual(expect.stringContaining("469(g)(2)"));
  });
});

/* Another rental with income and expenses of 12,000, and 10,000 of losses that the gain of the sale frees. */
describe("a rental that the owners kept in the year one of them died", () => {
  const KEPT = makeRentalFactKey("9-elm-street");
  const kept = (change: object = {}, carried = 10_000) => ({
    ...(base.facts.find(({ key }) => key === RENTAL)!.value as object),
    address: { street: "9 Elm Street", city: "Fresno", state: "CA", zip: "93701" },
    rentsReceived: 12_000,
    expenses: { repairs: 12_000 },
    depreciation: undefined,
    californiaDepreciation: undefined,
    disposedOfEntirely: false,
    activeParticipationWhenLossArose: true,
    priorYearUnallowedLoss: carried,
    ...change,
  });
  const withKept = (change: object, sale: Case["sale"], carried?: number) =>
    linesOf({
      sale,
      federal: 0,
      california: 0,
      more: [
        ["rental", KEPT, kept(change, carried)],
        ["rental", makeCaPassiveCarryoverKey(KEPT), carried ?? 10_000],
      ],
    });
  const DIED = diedOn("2025-02-01");

  it("asks whether the late owner had a part of it, and waits", () => {
    const { federalAgi, californiaAgi, pending } = withKept({}, DIED);
    expect(pending).toEqual([KEPT]);
    expect([federalAgi, californiaAgi]).toEqual([undefined, undefined]);
  });

  it("figures the losses of a rental that was the survivor's alone", () => {
    const own = withKept({ ownerDiedThisYear: false }, DIED);
    expect(own).toMatchObject({
      federalAgi: agi(10_000),
      californiaAgi: agi(10_000),
      pending: [],
    });
  });

  it("does not figure the losses of a rental that the late owner had a part of", () => {
    const { federalAgi, californiaAgi, reasons, pending } = withKept(
      { ownerDiedThisYear: true },
      DIED,
    );
    expect([federalAgi, californiaAgi, pending]).toEqual([undefined, undefined, []]);
    const named = [...reasons].filter((reason) => reason.includes("9-elm-street"));
    expect(named).toContainEqual(expect.stringContaining("469(g)(2)"));
  });

  it("asks nothing with no such losses, or no death this year", () => {
    expect(withKept({}, DIED, 0).pending).toEqual([]);
    expect(withKept({}, diedOn("2024-12-31")).pending).toEqual([]);
  });

  it("knows a death from the return's own date too, and not from an inheritance", () => {
    const rentals = [{ key: KEPT, value: kept() as RentalFactValue }];
    const fact = (key: string, value: unknown) => ({ category: "identity", key, value });
    const asks = (...facts: Parameters<typeof lateOwnersOf>[0]) => [
      ...lateOwnersOf(facts, rentals).asks,
    ];
    expect(asks()).toEqual([]);
    expect(asks(fact(DATE_OF_DEATH_KEYS.spouse, "04/02/2025"))).toEqual([KEPT]);
    expect(asks(fact(DATE_OF_DEATH_KEYS.taxpayer, "04/02/2025"))).toEqual([KEPT]);
    expect(asks(fact(DATE_OF_DEATH_KEYS.spouse, "04/02/2024"))).toEqual([]);
    const sale = base.facts.find(({ key }) =>
      key.startsWith("business_property_sale.san-joaquin"),
    )!;
    const sold = (change: object) => ({ ...sale, value: { ...(sale.value as object), ...change } });
    expect(asks(sold(DIED))).toEqual([KEPT]);
    expect(asks(sold({ ...DIED, dateAcquired: INHERITED }))).toEqual([]);
  });
});
