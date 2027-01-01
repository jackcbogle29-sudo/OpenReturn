/*
 * A specified service trade or business (SSTB) above this year's range is
 * absent from Part I. Its released loss keeps the percentage from the year
 * it arose (26 CFR 1.199A-3(b)(1)(iv)(C)(2) and (D), Example 2).
 */
import { describe, expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type RentalFactValue,
  type SCorporationK1FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { SSTB_CARRIED_LOSS_GAP } from "../../../../src/federal/8995-a-schedule-c/carryforward.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { denaScenario as dena } from "../../../scenarios/synthetic/dena/index.js";

const schedule = "form-8995-a-schedule-c";
const line2 = `${schedule}.0.line.2_prior_year_carryforward`;
const line6 = `${schedule}.0.line.6_net_loss_carryforward`;
const deduction = "form-1040.line.13a";

const fact = (key: string, value: unknown, category = "k1"): TaxFactRow => ({
  id: key,
  key,
  value,
  category,
  userId: dena.userId,
  taxYear: dena.taxYear,
  sourceNote: "Synthetic K-1 test",
  createdAt: "2026-01-31T00:00:00Z",
});

function corporation(
  id: number,
  income: number,
  holding: K1HoldingFactValue = {},
  wagesOnly = false,
) {
  const name = id === 0 ? "Service" : `Shop ${id}`;
  const slug = id === 0 ? "service" : `shop-${id}`;
  return [
    fact(makeSCorporationK1FactKey(slug), {
      form: "1120-S",
      entityName: name,
      entityEin: `00-000899${id}`,
      allocationPercent: 100,
      sharesAtStart: 100,
      sharesAtEnd: 100,
      boxes: [
        { box: "1", amount: income },
        { box: "17", code: "V" },
      ],
      section199A: {
        specifiedService: id === 0,
        qualifiedBusinessIncome: wagesOnly ? undefined : income,
        w2Wages: 50_000,
        qualifiedPropertyUbia: 0,
      },
    } satisfies SCorporationK1FactValue),
    fact(makeK1HoldingFactKey(slug), {
      owner: "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      stockBasisAtStart: 0,
      stockAcquiredAs: "purchased",
      ...holding,
    } satisfies K1HoldingFactValue),
  ];
}

const basis = (qualified?: number, loss = 10_000): K1HoldingFactValue => ({
  carriedLosses: { basis: { ordinaryBusinessLoss: loss } },
  carriedQualifiedBusinessLoss: qualified,
});

function evaluate(service: TaxFactRow[], shops = [12_600], wages = 300_000) {
  const result = evaluateScenario({
    filing: { id: "service-loss", taxYear: dena.taxYear },
    decisions: dena.decisions,
    facts: [
      ...dena.facts.filter((row) => row.category === "identity" && row.key !== "identity.ssn"),
      fact("identity.ssn", "666-00-8995", "identity"),
      fact(
        makeW2FactKey("employer"),
        {
          owner: "taxpayer",
          employerName: "Employer",
          employerEin: "00-0000001",
          box1: wages,
          box2: 50_000,
          box3: 176_100,
          box4: 10_918,
          box5: wages,
          box6: wages === 300_000 ? 5_250 : 2_610,
        },
        "wages",
      ),
      ...service,
      ...shops.flatMap((amount, index) => corporation(index + 1, amount)),
    ],
  });
  const field = (id: string) =>
    result.forms.get(id.split(".")[0])?.fields.find((entry) => entry.fieldId === id)?.result;
  const value = (id: string) => {
    const entry = field(id);
    return entry?.ok ? entry.value : undefined;
  };
  return {
    value,
    field,
    pending: pendingInputs(result).pendingFacts,
    files: result.filingInfo.mustFile?.[schedule]?.value,
  };
}

describe("Schedule C (Form 8995-A) line 2 includes a service K-1 left off Part I", () => {
  it("nets the qualified loss against the shop and carries the deduction into total tax", () => {
    const { value, pending } = evaluate(corporation(0, 50_000, basis(10_000)));
    expect.soft(value(line2)).toBe(10_000);
    expect.soft(value(`${schedule}.0.line.4_total_income`)).toBe(12_600);
    expect.soft(value("form-8995-a.0.line.2_a")).toBe(2_600);
    expect.soft(value(deduction)).toBe(520);
    // ($352,600 - $15,750 - $520) × 35% - $30,452.75 + $900 additional Medicare tax.
    expect(value("form-1040.line.24")).toBe(88_163);
    expect(pending).toEqual([]);
  });

  it("uses the stated 60% qualified part without applying this year's percentage", () => {
    const { value } = evaluate(corporation(0, 50_000, basis(6_000)));
    expect(value(line2)).toBe(6_000);
    expect(value(deduction)).toBe(1_320);
  });

  it("accepts an explicit zero when the loss year was also above the range", () => {
    const { value, pending, files } = evaluate(corporation(0, 50_000, basis(0)));
    expect(files).toBe(false);
    expect(value(deduction)).toBe(2_520);
    expect(value("form-1040.line.24")).toBe(87_463);
    expect(pending).toEqual([]);
  });

  it("carries a loss exceeding this year's positive QBI to line 6", () => {
    const { value } = evaluate(corporation(0, 50_000, basis(20_000, 20_000)));
    expect(value(line6)).toBe(7_400);
    expect(value(deduction)).toBe(0);
  });

  it("carries the full amount even when Part I is empty", () => {
    const { value } = evaluate(corporation(0, 50_000, basis(10_000)), []);
    expect(value(line2)).toBe(10_000);
    expect(value(line6)).toBe(10_000);
    expect(value(deduction)).toBe(0);
  });

  it("apportions the loss by the two shops' positive QBI", () => {
    const { value } = evaluate(corporation(0, 50_000, basis(10_000)), [12_600, 37_400]);
    expect(value(`${schedule}.0.line.1_col_b_loss_netting_a`)).toBe(2_520);
    expect(value(`${schedule}.0.line.1_col_b_loss_netting_b`)).toBe(7_480);
    expect(value(deduction)).toBe(8_000);
  });

  it("uses the same loss on later copies without counting it twice", () => {
    // Two rentals keep the K-1s and the carried loss within Schedule E's four rows.
    const rentals = [1, 2].map((id) =>
      fact(
        makeRentalFactKey(`unit-${id}`),
        {
          propertyType: "single_family",
          address: { street: `${id} Elm St`, city: "Reno", state: "NV", zip: "89503" },
          fairRentalDays: 365,
          personalUseDays: 0,
          rentsReceived: 25_000,
          activeParticipation: true,
          materiallyParticipated: true,
          allInvestmentAtRisk: true,
          priorYearUnallowedLoss: 0,
          tradeOrBusiness: true,
          qualifiedBusiness: true,
          specifiedService: false,
          w2WagesPaid: 0,
          qualifiedPropertyUbia: 250_000,
        } satisfies RentalFactValue,
        "rental",
      ),
    );
    const { pending, field } = evaluate(
      [
        ...corporation(0, 50_000, basis(10_000)),
        ...rentals,
        fact("rental.payments_require_1099", false, "rental"),
        fact("rental.real_estate_professional", true, "rental"),
      ],
      [12_600, 37_400],
    );
    expect.soft(pending).toEqual([]);
    expect.soft(field("form-1040.line.11a")).toMatchObject({ ok: true, value: 440_000 });
    expect
      .soft(field(`${schedule}.0.line.4_total_income`))
      .toMatchObject({ ok: true, value: 100_000 });
    expect(field(deduction)).toMatchObject({ ok: true, value: 18_000 });
  });

  it("allows the oldest $45,000 from 2017 first, leaving $5,000 of qualified loss", () => {
    const { value } = evaluate(
      corporation(0, 50_000, {
        ...basis(15_000, 60_000),
        carriedLossYears: [
          { year: 2024, loss: 15_000, qualified: 15_000 },
          { year: 2017, loss: 45_000, qualified: 0 },
        ],
      }),
    );
    expect(value(line2)).toBe(5_000);
    expect(value(deduction)).toBe(1_520);
  });

  it("still stops for a carried loss inside the phase-in range", () => {
    const { field } = evaluate(corporation(0, 50_000, basis(10_000)), [12_600], 180_000);
    expect(field(line2)).toMatchObject({ unsupported: true, reason: SSTB_CARRIED_LOSS_GAP });
  });
});

describe("a missing qualified part is different from a missing current-year amount", () => {
  it("asks for the holding even with only wages on the statement", () => {
    const run = evaluate(corporation(0, 50_000, basis(), true));
    expect(run.pending).toEqual([makeK1HoldingFactKey("service")]);
  });

  it("uses the answered part even with only wages on the statement", () => {
    const run = evaluate(corporation(0, 50_000, basis(10_000), true));
    expect(run.pending).toEqual([]);
    expect(run.value(deduction)).toBe(520);
  });

  it("does not need the omitted SSTB's current QBI when there is no carryover", () => {
    const run = evaluate(corporation(0, 50_000, {}, true));
    expect(run.pending).toEqual([]);
    expect(run.files).toBe(false);
    expect(run.value(deduction)).toBe(2_520);
  });

  const sale = (qualified?: number) => [
    fact(makePartnershipK1FactKey("sold"), {
      form: "1065",
      entityName: "Sold Services",
      entityEin: "00-0008996",
      boxes: [{ box: "1", amount: -100 }],
      section199A: {
        specifiedService: true,
        qualifiedBusinessIncome: -100,
        w2Wages: 0,
        qualifiedPropertyUbia: 0,
      },
    } satisfies PartnershipK1FactValue),
    fact(makeK1HoldingFactKey("sold"), {
      owner: "taxpayer",
      materiallyParticipated: false,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 50_000,
      carriedLosses: { passive: 10_000 },
      disposedOfEntirely: true,
      gainOnDisposition: 0,
      carriedPassiveQualifiedBusinessLoss: qualified,
    } satisfies K1HoldingFactValue),
  ];

  it("names the sold partnership's unknown passive loss share and holds the deduction", () => {
    const { field, value } = evaluate(sale());
    expect(field(line2)).toMatchObject({
      unsupported: true,
      reason: expect.stringMatching(/Sold Services.*passive or at-risk/),
    });
    expect(value(deduction)).toBeUndefined();
  });

  it("nets the passive loss once its qualified part is given", () => {
    const { value } = evaluate(sale(10_000));
    expect(value(line2)).toBe(10_000);
    expect(value(deduction)).toBe(520);
  });
});
