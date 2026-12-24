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
  INHERITED,
  makeCaPassiveCarryoverKey,
  type BusinessPropertySaleFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario } from "../../../../src/index.js";
import { theodrinScenario as base } from "../../../scenarios/synthetic/theodrin/index.js";

const RENTAL = base.facts.find(({ key }) => key.startsWith("rental.property."))!.key;

interface Case {
  sale?: Partial<BusinessPropertySaleFactValue>;
  federal?: number;
  california?: number;
}

/* The return with the sale's facts changed and these losses carried. */
function linesOf({ sale = {}, federal = 20_000, california = 20_000 }: Case) {
  const changed = ({ key, value }: TaxFactRow): unknown => {
    if (key.startsWith("business_property_sale.san-joaquin"))
      return { ...(value as object), ...sale };
    if (key === RENTAL) return { ...(value as object), priorYearUnallowedLoss: federal };
    return key === makeCaPassiveCarryoverKey(RENTAL) ? california : value;
  };
  const { forms } = evaluateScenario({
    filing: { id: base.name, taxYear: base.taxYear },
    facts: base.facts.map((fact) => ({ ...fact, value: changed(fact) })),
    decisions: base.decisions,
    authEmail: null,
  });
  const results = [...forms.values()].flatMap(({ fields }) => fields);
  const amount = (fieldId: string) => {
    const result = results.find((field) => field.fieldId === fieldId)?.result;
    return result?.ok ? result.value : undefined;
  };
  return {
    federalAgi: amount("form-1040.line.11a"),
    californiaAgi: amount("form-540.line.17_ca_agi"),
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
