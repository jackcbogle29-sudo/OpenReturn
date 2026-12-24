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
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeW2FactKey,
  NO_BUSINESS,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  type BusinessPropertySaleFactValue,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { MAGI_WITH_K1_GAP } from "../../../../src/federal/8582/magiGap.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { alexScenario as base } from "../../../scenarios/alex/index.js";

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

function view(
  wages: number,
  soldFacts: TaxFactRow[],
  earlierLosses = 0,
  birch: Partial<RentalFactValue> = { priorYearUnallowedLoss: 30000 },
) {
  const facts = [
    ...base.facts.filter((fact) => !fact.key.startsWith("employer.")),
    w2(wages),
    row("rental", RENTAL_KEYS.paymentsRequire1099, false),
    row("rental", RENTAL_KEYS.realEstateProfessional, false),
    rental("maple", { priorYearUnallowedLoss: 0, disposedOfEntirely: true }),
    rental("birch", birch),
    row("other", SECTION_1231_KEYS.nonrecapturedLosses, earlierLosses),
    ...soldFacts,
  ];
  return evaluate(facts, decisions);
}

function run(...given: Parameters<typeof view>) {
  const { value } = view(...given);
  return {
    line3: value("form-8582", "0.line.3_combined"),
    line6: value("form-8582", "0.line.6_modified_agi"),
    line9: value("form-8582", "0.line.9_special_allowance"),
    line11: value("form-8582", "0.line.11_total_losses_allowed"),
    agi: value("form-1040", "line.11a"),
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

  /* No amount is figured from a rental's sale and a Schedule K-1 together where line 6 or the K-1's loss needs both. */
  describe("beside a Schedule K-1", () => {
    const k1 = (amount: number, materiallyParticipated: boolean) => [
      row("k1", makePartnershipK1FactKey("teal"), {
        form: "1065",
        entityName: "Teal LP",
        entityEin: "00-0000066",
        partnerType: "general",
        boxes: [{ box: "1", amount }],
      } satisfies PartnershipK1FactValue),
      row("k1", makeK1HoldingFactKey("teal"), {
        owner: "taxpayer",
        materiallyParticipated,
        netIncomeSource: "none",
        allInvestmentAtRisk: true,
        partnershipBasisAtStart: 90000,
      } satisfies K1HoldingFactValue),
    ];
    const beside = (facts: TaxFactRow[], birchCarried: number, birchMore = {}) => {
      const { result, value } = view(120000, [maple(), ...facts], 0, {
        priorYearUnallowedLoss: birchCarried,
        ...birchMore,
      });
      const reasons = [...result.forms.values()].flatMap(({ fields }) =>
        fields.flatMap(({ result: each }) =>
          !each.ok && each.unsupported && !each.assumedNone ? [each.reason] : [],
        ),
      );
      return { agi: value("form-1040", "line.11a"), reasons: reasons.join("\n") };
    };

    it("line 6 stays a named gap", () => {
      const { agi, reasons } = beside(k1(3000, true), 30000);
      expect(agi).toBeUndefined();
      expect(reasons).toContain(MAGI_WITH_K1_GAP);
    });

    it("a passive K-1's loss stays a named gap", () => {
      const { agi, reasons } = beside(k1(-3000, false), 0);
      expect(agi).toBeUndefined();
      expect(reasons).toContain("the return's other passive activities are not known");
    });

    it("an income that no limit touches is added once", () => {
      expect(beside(k1(3000, false), 0).agi).toBe(135000);
    });
  });
});
