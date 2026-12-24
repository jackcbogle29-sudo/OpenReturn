/*
 * A whole return with partnership or S corporation K-1s, for the K-1 tests: the
 * synthetic Cadsuane scenario (single, Florida) with 400,000 of wages and the
 * K-1s given here in place of the scenario's. Made-up entities.
 */

import {
  isK1FactKey,
  isK1HoldingFactKey,
  isW2FactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeSCorporationK1FactKey,
  RENTAL_KEYS,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type RentalFactValue,
  type SCorporationK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";

const harness = scenarioHarness(base);
export const { row, decisionsWith } = harness;

const ownFacts = (wages: number) =>
  base.facts
    .filter(({ key }) => !isK1FactKey(key) && !isK1HoldingFactKey(key))
    .map((fact) =>
      isW2FactKey(fact.key)
        ? { ...fact, value: { ...(fact.value as W2FactValue), box1: wages, box5: wages } }
        : fact,
    );

export const LP_KEY = makePartnershipK1FactKey("fund");
export const LP_HOLDING_KEY = makeK1HoldingFactKey("fund");
export const LP_NAME = "Harbor Royalty Fund LP";

/* A limited partner who does not work in the business, all at risk, with $50,000 of basis at the start. */
export function limitedPartner(
  boxes: K1Box[],
  holding: Partial<K1HoldingFactValue> = {},
  k1: Partial<PartnershipK1FactValue> = {},
): TaxFactRow[] {
  return [
    row("k1", LP_KEY, {
      form: "1065",
      entityName: LP_NAME,
      entityEin: "00-0008201",
      partnerType: "limited",
      boxes,
      ...k1,
    }),
    row("k1", LP_HOLDING_KEY, {
      owner: "taxpayer",
      materiallyParticipated: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 50000,
      ...holding,
    }),
  ];
}

export const S_KEY = makeSCorporationK1FactKey("press");
export const S_HOLDING_KEY = makeK1HoldingFactKey("press");

/* A shareholder who works in the business, all at risk, with $20,000 of stock basis at the start. */
export function shareholder(
  boxes: K1Box[],
  holding: Partial<K1HoldingFactValue> = {},
  k1: Partial<SCorporationK1FactValue> = {},
): TaxFactRow[] {
  return [
    row("k1", S_KEY, {
      form: "1120-S",
      entityName: "Dockside Press, Inc.",
      entityEin: "00-0008202",
      sharesAtStart: 100,
      sharesAtEnd: 100,
      boxes,
      ...k1,
    }),
    row("k1", S_HOLDING_KEY, {
      owner: "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      stockBasisAtStart: 20000,
      ...holding,
    }),
  ];
}

/* The return's own rental, with active participation and this loss. */
export function ownRental(loss: number): TaxFactRow[] {
  const rental: RentalFactValue = {
    propertyType: "single_family",
    address: { street: "9 Elm Street", city: "Tampa", state: "FL", zip: "33602" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { repairs: 10000 + loss },
    activeParticipation: true,
    allInvestmentAtRisk: true,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
    qualifiedBusiness: false,
    specifiedService: false,
  };
  return [
    row("rental", makeRentalFactKey("elm-street"), rental),
    row("rental", RENTAL_KEYS.realEstateProfessional, false),
    row("rental", RENTAL_KEYS.paymentsRequire1099, false),
  ];
}

/* `wages` in place of the 400,000. */
export function evaluateK1s(facts: TaxFactRow[], decisions = base.decisions, wages = 400000) {
  const run = harness.evaluate([...ownFacts(wages), ...facts], decisions);
  /* A line's gap text; undefined when it is no gap. */
  const gapOf = (formId: string, line: string) => {
    const result = run.field(formId, line);
    return result?.ok === false && result.unsupported === true ? result.reason : undefined;
  };
  return { ...run, gapOf };
}
