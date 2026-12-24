/*
 * One return with a rental sold whole (its building below its basis, its land
 * above), a cabin whose California depreciation is stated, and two passive K-1s,
 * one with a section 1231 gain: the theodrin return
 * (tests/scenarios/synthetic/theodrin) with other prices. Worked by hand first.
 *
 * | Activity | Federal | California |
 * | --- | --- | --- |
 * | House: 12,000 - 17,000 - 20,000 carried, building -30,000, land 70,000 | 15,000 | 15,000 |
 * | Cabin: 10,000 - 45,000, depreciation 15,000 or 5,000 | -50,000 | -40,000 |
 * | Fund: box 1 -8,000 (California 1,000 less), box 10 45,000 | 37,000 | 38,000 |
 * | Mill: box 1 -4,000 (California 2,000 more) | -4,000 | -6,000 |
 * | Line 3 of Form 8582, of FTB 3801 | -2,000 | 7,000 |
 *
 * Federal losses are allowed up to the income, so AGI is the wages, 200,000.
 * California allows every loss and has 7,000 left over.
 */

import { describe, expect, it } from "vitest";
import {
  makeCaPassiveCarryoverKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  type K1Box,
  type K1HoldingFactValue,
  type RentalFactValue,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../../helpers/scenarioHarness.js";
import { FORM_KEY } from "../../../../scenarios/synthetic/theodrin/facts.js";
import { theodrinScenario as base } from "../../../../scenarios/synthetic/theodrin/index.js";

const harness = scenarioHarness(base);
const HOUSE = base.facts.find(({ key }) => key.startsWith("rental.property."))!;
const CABIN = makeRentalFactKey("cabin");

/* The building at 134,000 (basis 164,000) and the land at 162,000 (basis 92,000), expenses counted. */
const PRICES = { building: 134000, land: 162000 };
const sold = base.facts.map((fact) => {
  const changed = (more: object) => ({ ...fact, value: { ...(fact.value as object), ...more } });
  if (fact.key === FORM_KEY) return changed({ box2: PRICES.building + PRICES.land });
  if (fact.key.endsWith("-building")) return changed({ grossSalesPrice: PRICES.building });
  return fact.key.endsWith("-land") ? changed({ grossSalesPrice: PRICES.land }) : fact;
});

const cabin: TaxFactRow[] = [
  harness.row("rental", CABIN, {
    ...(HOUSE.value as RentalFactValue),
    address: { street: "7 Pine Ridge", city: "Oakhurst", state: "CA", zip: "93644" },
    rentsReceived: 10000,
    expenses: { taxes: 20000, repairs: 25000, depreciationOrDepletion: 15000 },
    californiaDepreciation: 5000,
    activeParticipation: false,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
  } satisfies RentalFactValue),
  harness.row("rental", makeCaPassiveCarryoverKey(CABIN), 0),
];

function limitedPartner(id: string, boxes: K1Box[], answers: Partial<K1HoldingFactValue>) {
  const key = makePartnershipK1FactKey(id);
  return [
    harness.row("k1", key, {
      form: "1065",
      entityName: `${id} LP`,
      entityEin: `00-000${id.length}066`,
      partnerType: "limited",
      boxes,
    }),
    harness.row("k1", makeK1HoldingFactKey(id), {
      owner: "taxpayer",
      materiallyParticipated: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 90000,
      ...answers,
    }),
    harness.row("rental", makeCaPassiveCarryoverKey(key), 0),
  ];
}

const run = (californiaSection1231Gain: number) =>
  harness.evaluate([
    ...sold,
    ...cabin,
    ...limitedPartner(
      "Orchard",
      [
        { box: "1", amount: -8000 },
        { box: "10", amount: 45000 },
      ],
      { californiaScheduleEAdjustment: 1000, californiaSection1231Gain },
    ),
    ...limitedPartner("Mill", [{ box: "1", amount: -4000 }], {
      californiaScheduleEAdjustment: -2000,
    }),
  ]);

describe("a rental sold whole and K-1s on one return", () => {
  it("Form 4797 takes both parts of the sale and the K-1's gain, and Form 8582 limits only the others", () => {
    const { value, pending } = run(45000);
    expect(pending.pendingFacts).toEqual([]);
    // -30,000 + 70,000 + 45,000: the building's loss is allowed in full, and each amount counts once.
    expect(value("form-4797", "0.line.7_net_section_1231_gain_loss")).toBe(85000);
    expect(value("schedule-d", "0.line.11_long_term_gain_other_forms")).toBe(85000);
    expect(value("form-8582", "0.line.3_combined")).toBe(-2000);
    expect(value("form-1040", "line.11b")).toBe(200000);
  });

  it("FTB 3801 takes the stated depreciation, the sale and the California K-1s", () => {
    const { value, files } = run(45000);
    expect(value("form-3801", "0.line.1d_rental_real_estate_combined")).toBe(15000);
    expect(value("form-3801", "0.line.3_total_passive_income_or_loss")).toBe(7000);
    // -25,000 - 40,000 - 7,000 - 6,000 in California, less the federal -85,000.
    expect(value("schedule-ca", "0.line.b5_additions")).toBe(7000);
    expect(files("schedule-d-1")).toBe(false);
    expect(value("form-540", "line.17_ca_agi")).toBe(207000);
  });

  it("Schedule D-1 takes the sold rental's loss beside a California gain that differs", () => {
    const { value } = run(47000);
    expect(value("form-3801", "0.line.3_total_passive_income_or_loss")).toBe(9000);
    expect(value("schedule-d-1", "0.line.7_net_section_1231_gain_loss")).toBe(87000);
    expect(value("form-1040", "line.11b")).toBe(200000);
    expect(value("form-540", "line.17_ca_agi")).toBe(209000);
  });
});
