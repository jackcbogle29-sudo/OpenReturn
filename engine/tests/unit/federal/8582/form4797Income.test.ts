/*
 * Form 8582 line 6 with a passive rental sold at a gain beside another with a
 * loss. Line 6 leaves passive activity income out
 * (irs-pub-925-2025::sec::rental-activities::b10), so Form 4797 is figured again
 * without the rental's sale (8582/form4797Income.ts).
 *
 * Single, wages only. Maple breaks even and is sold whole at a $12,000 gain;
 * birch breaks even, is kept, and has $30,000 carried with active
 * participation. Line 3: 12,000 - 30,000.
 */

import { describe, expect, it } from "vitest";
import {
  makeBusinessPropertySaleFactKey,
  makeRentalFactKey,
  makeW2FactKey,
  NO_BUSINESS,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { alexScenario as base } from "../../../scenarios/alex/index.js";
import { evaluateK1s, limitedPartner, ownRental } from "../passThrough/k1Return.js";

const { row, evaluate } = scenarioHarness(base);
const employer = base.facts.find((fact) => fact.key.startsWith("employer."))!;

const w2 = (box1: number) =>
  row(employer.category, makeW2FactKey("northstar"), {
    ...(employer.value as object),
    box1,
    box3: Math.min(box1, 176100),
    box5: box1,
  });

const rental = (id: string, more: Partial<RentalFactValue>) =>
  row("rental", makeRentalFactKey(id), {
    propertyType: "single_family",
    address: { street: `9 ${id} Street`, city: "Austin", state: "TX", zip: "78701" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { taxes: 10000 },
    activeParticipation: true,
    activeParticipationWhenLossArose: true,
    allInvestmentAtRisk: true,
    qualifiedBusiness: false,
    ...more,
  });

const sale = (id: string, more: Partial<BusinessPropertySaleFactValue>) =>
  row("other", makeBusinessPropertySaleFactKey(id), {
    description: id,
    kind: "land",
    dateAcquired: "2018-03-01",
    dateSold: "2025-07-01",
    grossSalesPrice: 112000,
    costOrOtherBasis: 100000,
    ...more,
  });

/* The sale files Schedule D; the base return says that it has none. */
const decisions = base.decisions.filter(
  (each) => !each.decisionKey.endsWith("must_file_schedule_d"),
);

function run(wages: number, soldFacts: TaxFactRow[], earlierLosses = 0) {
  const facts = [
    ...base.facts.filter((fact) => !fact.key.startsWith("employer.")),
    w2(wages),
    row("rental", RENTAL_KEYS.paymentsRequire1099, false),
    row("rental", RENTAL_KEYS.realEstateProfessional, false),
    rental("maple", { priorYearUnallowedLoss: 0, disposedOfEntirely: true }),
    rental("birch", { priorYearUnallowedLoss: 30000 }),
    row("other", SECTION_1231_KEYS.nonrecapturedLosses, earlierLosses),
    ...soldFacts,
  ];
  const view = evaluate(facts, decisions);
  return {
    line3: view.value("form-8582", "0.line.3_combined"),
    line6: view.value("form-8582", "0.line.6_modified_agi"),
    line9: view.value("form-8582", "0.line.9_special_allowance"),
    line11: view.value("form-8582", "0.line.11_total_losses_allowed"),
    agi: view.value("form-1040", "line.11a"),
  };
}

const maple = (more: Partial<BusinessPropertySaleFactValue> = {}) =>
  sale("maple-land", { rentalId: "maple", ...more });

describe("Form 8582 line 6 without a passive rental's Form 4797 gain", () => {
  it("gives the allowance that the gain would have taken", () => {
    // Line 9: (150,000 - 120,000) / 2. AGI: 120,000 + 12,000 - 27,000.
    const figured = { line3: -18000, line6: 120000, line9: 15000, line11: 27000, agi: 105000 };
    expect(run(120000, [maple()])).toEqual(figured);
    // Held a year or less: an ordinary gain, on Schedule 1 line 4.
    expect(run(120000, [maple({ dateAcquired: "2025-01-10" })])).toMatchObject(figured);
    // Line 8 makes 5,000 of it ordinary; both parts come out.
    expect(run(120000, [maple()], 5000)).toMatchObject(figured);
  });

  it("figures the return of a filer whose income leaves no allowance", () => {
    // The gain allows as much of birch's loss: AGI is the wages.
    const figured = { line6: 200000, line9: 0, line11: 12000, agi: 200000 };
    expect(run(200000, [maple()])).toMatchObject(figured);
  });

  it("keeps another sale's loss, which no longer nets with the gain", () => {
    const own = sale("own-lot", { grossSalesPrice: 96000, businessId: NO_BUSINESS });
    // Without the gain the $4,000 is ordinary. Line 9: (150,000 - 116,000) / 2. AGI: 120,000 + 8,000 - 29,000.
    const figured = { line3: -18000, line6: 116000, line9: 17000, line11: 29000, agi: 99000 };
    expect(run(120000, [maple(), own])).toMatchObject(figured);
  });

  it("counts a rental sold whole at an overall loss, which is not on Form 8582", () => {
    // Line 9: (150,000 - 115,000) / 2. AGI: 120,000 - 5,000 - 17,500.
    const figured = { line3: -30000, line6: 115000, line9: 17500, line11: 17500, agi: 97500 };
    expect(run(120000, [maple({ grossSalesPrice: 95000 })])).toMatchObject(figured);
  });

  it("leaves out a passive K-1's section 1231 gain", () => {
    const birch = ownRental(0).map((fact) =>
      fact.key.startsWith("rental.property.")
        ? {
            ...fact,
            value: {
              ...(fact.value as object),
              priorYearUnallowedLoss: 30000,
              activeParticipationWhenLossArose: true,
            },
          }
        : fact,
    );
    const facts = [
      ...limitedPartner([{ box: "10", amount: 12000 }]),
      row("other", SECTION_1231_KEYS.nonrecapturedLosses, 0),
      ...birch,
    ];
    const view = evaluateK1s(facts, undefined, 120000);
    // The K-1's 12,000 is on line 2a, in place of maple's on line 1a.
    expect(view.value("form-8582", "0.line.1d_rental_combined")).toBe(-30000);
    expect(view.value("form-8582", "0.line.6_modified_agi")).toBe(120000);
    expect(view.value("form-8582", "0.line.9_special_allowance")).toBe(15000);
    expect(view.value("form-1040", "line.11a")).toBe(105000);
  });
});
