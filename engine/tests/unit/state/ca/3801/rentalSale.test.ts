/*
 * A rental's property sold, on FTB 3801 and Schedule D-1 (decision 3801-2):
 * the theodrin return (tests/scenarios/synthetic/theodrin) with a second
 * rental, a smaller gain or a loss.
 */

import { describe, expect, it } from "vitest";
import {
  makeCaPassiveCarryoverKey,
  makeRentalFactKey,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../../src/index.js";
import { PASSIVE_K1_GAP } from "../../../../../src/state/ca/3801/formScope.js";
import { californiaRentalGains } from "../../../../../src/state/ca/3801/rentalSales.js";
import { decisionsWithPreparerStyle } from "../../../../helpers/preparer.js";
import { cadsuaneScenario } from "../../../../scenarios/synthetic/cadsuane/index.js";
import { FORM_KEY } from "../../../../scenarios/synthetic/theodrin/facts.js";
import { theodrinScenario as base } from "../../../../scenarios/synthetic/theodrin/index.js";

const isBuilding = (fact: TaxFactRow) => fact.key.endsWith("-building");
const isSale = (fact: TaxFactRow) => fact.key.startsWith("business_property_sale.san-joaquin");
const RENTAL = base.facts.find((fact) => fact.key.startsWith("rental.property."))!;
const CABIN = makeRentalFactKey("cabin");

/*
 * The facts with the building and the land sold at these gains: $240,000 of cost
 * and $24,000 of expenses less $100,000 of depreciation, and $92,000 for the land.
 * The Form 1099-S shows the two prices.
 */
const soldAt = (
  buildingGain: number,
  landGain: number,
  building: Partial<BusinessPropertySaleFactValue> = {},
): TaxFactRow[] =>
  base.facts.map((fact) => {
    if (fact.key === FORM_KEY) {
      const box2 = 164000 + buildingGain + 92000 + landGain;
      return { ...fact, value: { ...(fact.value as object), box2 } };
    }
    if (!isSale(fact)) return fact;
    const changes = isBuilding(fact)
      ? { grossSalesPrice: 164000 + buildingGain, ...building }
      : { grossSalesPrice: 92000 + landGain };
    return { ...fact, value: { ...(fact.value as object), ...changes } };
  });

/* The rental was not sold whole: he keeps a part of it. */
const inPart = (facts: TaxFactRow[]): TaxFactRow[] =>
  facts.map((fact) =>
    fact.key === RENTAL.key
      ? { ...fact, value: { ...(fact.value as object), disposedOfEntirely: false } }
      : fact,
  );

/* A second rental with a $50,000 loss; a manager does everything unless he takes part. */
const cabin = (activeParticipation: boolean): TaxFactRow[] => {
  const value: RentalFactValue = {
    ...(RENTAL.value as RentalFactValue),
    address: { street: "7 Pine Ridge", city: "Oakhurst", state: "CA", zip: "93644" },
    rentsReceived: 10000,
    expenses: { taxes: 20000, repairs: 40000 },
    californiaDepreciation: undefined,
    activeParticipation,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
  };
  return [
    { ...RENTAL, id: "cabin", key: CABIN, value },
    { ...RENTAL, id: "cabin-ca", key: makeCaPassiveCarryoverKey(CABIN), value: 0 },
  ];
};

function run(facts: TaxFactRow[]) {
  const result = evaluateScenario({
    filing: { id: base.name, taxYear: base.taxYear },
    facts,
    decisions: decisionsWithPreparerStyle(base),
  });
  const field = (formId: string, id: string) =>
    result.forms.get(formId)?.fields.find((each) => each.fieldId === `${formId}.${id}`)?.result as
      { ok: boolean; value?: unknown; reason?: string } | undefined;
  const files = (formId: string) => {
    const form = result.forms.get(formId);
    return form?.mustFile.ok === true && form.mustFile.value === true;
  };
  return {
    files,
    value: (formId: string, id: string) => field(formId, id)?.value,
    reason: (formId: string, id: string) => field(formId, id)?.reason,
    pending: pendingInputs(result).pendingFacts,
  };
}

const LINE_5 = "0.line.b5_additions";

describe("a rental sold at a gain", () => {
  // The same $40,000: all of it gain, or a building below its basis and land above it.
  it.each([
    [30000, 10000],
    [-30000, 70000],
  ])("offsets another rental's loss on FTB 3801 as on Form 8582 (%d and %d)", (one, other) => {
    // Line 2d: a $50,000 loss. Line 3: 40,000 - 25,000 - 50,000; no allowance without active participation.
    const { value, files, pending } = run([...soldAt(one, other), ...cabin(false)]);
    expect(value("form-3801", "0.line.1d_rental_real_estate_combined")).toBe(15000);
    expect(value("form-3801", "0.line.3_total_passive_income_or_loss")).toBe(-35000);
    expect(value("form-3801", "2.part8.row1_col_b_unallowed_loss")).toBe(35000);
    expect(value("form-3801", "2.part8.row1_col_c_allowed_loss")).toBe(15000);
    // The house's $25,000 and $15,000 of the cabin's loss, for both returns: no adjustment.
    const total = "1.adjustment_worksheet.2c_schedule_e_total_california_amount";
    expect(value("form-3801", total)).toBe(-40000);
    expect(value("schedule-e", "0.line.26_total_income_or_loss")).toBe(-40000);
    expect(value("form-540", "line.17_ca_agi")).toBe(200000 + 40000 - 40000);
    expect(files("schedule-d-1")).toBe(false);
    expect(pending).toEqual([]);
  });

  it("takes the California gain: less depreciation, less gain, less of the other loss", () => {
    const facts = soldAt(30000, 10000, { californiaDepreciationAllowed: 90000 });
    const { value, files } = run([...facts, ...cabin(false)]);
    expect(value("form-3801", "2.part4.row1_col_a_net_income")).toBe(30000);
    expect(value("form-3801", "2.part8.row1_col_c_allowed_loss")).toBe(5000);
    expect(value("schedule-ca", LINE_5)).toBe(10000);
    expect(files("schedule-d-1")).toBe(true);
    // Federal 200,000 + 40,000 - 40,000; California 200,000 + 30,000 - 30,000.
    expect(value("form-540", "line.17_ca_agi")).toBe(200000);
  });

  it("leaves the gain out of line 6 where Part II needs it, as on Form 8582", () => {
    // Line 3: 40,000 - 25,000 - 50,000. Wages of 200,000 leave no allowance, so the gain allows 40,000.
    const { value, pending } = run([...soldAt(30000, 10000), ...cabin(true)]);
    expect(value("form-8582", "0.line.6_modified_agi")).toBe(200000);
    expect(value("form-8582", "0.line.9_special_allowance")).toBe(0);
    expect(value("form-3801", "0.line.6_federal_modified_agi")).toBe(200000);
    expect(value("form-1040", "line.11a")).toBe(200000);
    expect(value("form-540", "line.17_ca_agi")).toBe(200000);
    expect(pending).toEqual([]);
  });
});

/*
 * usc-26-2025::sec::s469::g-1: he sold all of it to a stranger, so the building's
 * $30,000 loss is allowed in full beside the land's $70,000 gain. The year's
 * loss is $5,000 and the carried one $20,000. By hand:
 * - AGI 200,000 + 40,000 - 25,000 = 215,000, taxable 199,250; tax 31,067 on
 *   159,250 of ordinary income and 6,000 on the gain; 570 of net investment
 *   income tax on 15,000.
 * - California: taxable 209,294; tax 15,903 less the credit of 153.
 */
describe("a rental sold whole, the building at a loss and the land at a gain", () => {
  it("files Form 4797, Form 8582 and Schedule D with both in full, and California agrees", () => {
    const { value, files, pending } = run(soldAt(-30000, 70000));
    expect(value("form-4797", "0.line.7_net_section_1231_gain_loss")).toBe(40000);
    expect(value("form-8582", "0.part4.row_1_col_a_net_income")).toBe(40000);
    expect(value("form-8582", "0.part4.row_1_col_b_net_loss")).toBe(5000);
    expect(value("form-8582", "0.part4.row_1_col_c_unallowed_loss")).toBe(20000);
    expect(value("schedule-d", "1.line.16_combined_gain_loss")).toBe(40000);
    expect(value("schedule-d", "1.line.19_unrecaptured_sec1250_gain") ?? 0).toBe(0);
    expect(value("schedule-e", "0.line.26_total_income_or_loss")).toBe(-25000);
    expect(value("form-1040", "line.11a")).toBe(215000);
    expect(value("form-1040", "line.24")).toBe(31067 + 6000 + 570);
    expect(files("schedule-d-1")).toBe(false);
    expect(value("form-540", "line.17_ca_agi")).toBe(215000);
    expect(value("form-540", "line.64_total_tax")).toBe(15750);
    expect(pending).toEqual([]);
  });

  it("Schedule D-1 takes the larger California loss in full", () => {
    // $10,000 less California depreciation: a $40,000 loss on the building.
    const { value, files } = run(soldAt(-30000, 70000, { californiaDepreciationAllowed: 90000 }));
    expect(files("schedule-d-1")).toBe(true);
    expect(value("form-540", "line.17_ca_agi")).toBe(205000);
  });

  it("the sale's loss is not counted again on Schedule E when other income covers it", () => {
    // Rents of $60,000 more: 55,000 of income, less 20,000 carried and a net loss of 10,000 on the sale.
    const facts = soldAt(-30000, 20000).map((fact) => {
      const { rentsReceived = 0, ...rental } = fact.value as RentalFactValue;
      return fact.key === RENTAL.key
        ? { ...fact, value: { ...rental, rentsReceived: rentsReceived + 60000 } }
        : fact;
    });
    const { value } = run(facts);
    expect(value("form-1040", "line.11a")).toBe(225000);
    expect(value("form-540", "line.17_ca_agi")).toBe(225000);
  });

  it("is a gap when a part of the rental was kept: Form 8582 decides on the loss", () => {
    const { reason } = run(inPart(soldAt(-30000, 70000)));
    expect(reason("form-4797", "0.line.7_net_section_1231_gain_loss")).toContain(
      "only as Form 8582 allows it",
    );
  });
});

describe("a rental sold whole at an overall loss", () => {
  /*
   * FTB 3801 Step 4 and the Form 8582 instructions, Dispositions: the entire
   * $5,000 current loss and $20,000 carryover count, apart from Form 4797.
   */
  it.each([
    [15_000, 5_000, 195_000],
    [-20_000, -12_000, 143_000],
  ])("releases the losses with building %d and land %d", (building, land, agi) => {
    const { value, pending } = run(soldAt(building, land));
    expect(value("schedule-e", "0.line.26_total_income_or_loss")).toBe(-25_000);
    expect(value("form-1040", "line.11a")).toBe(agi);
    expect(value("form-3801", "1.adjustment_worksheet.2c_schedule_e_total_california_amount")).toBe(
      -25_000,
    );
    expect(value("form-3801", "2.part4.row1_col_c_prior_unallowed_loss")).toBeUndefined();
    expect(value("form-540", "line.17_ca_agi")).toBe(agi);
    expect(pending).toEqual([]);
  });

  it("takes the California carryover off Schedule E income even with a loss on the sale", () => {
    const facts = soldAt(-20_000, -12_000).map((fact) =>
      fact.key === makeCaPassiveCarryoverKey(RENTAL.key) ? { ...fact, value: 30_000 } : fact,
    );
    const { value } = run(facts);
    expect(value("form-1040", "line.11a")).toBe(143_000);
    expect(value("form-3801", "1.adjustment_worksheet.2c_schedule_e_total_california_amount")).toBe(
      -35_000,
    );
    expect(value("schedule-ca", "0.line.b5_subtractions")).toBe(10_000);
    expect(value("form-540", "line.17_ca_agi")).toBe(133_000);
  });
});

describe("what FTB 3801 does not place", () => {
  it("includes a K-1 rental's income federally and keeps the California K-1 stop", () => {
    const rent = cadsuaneScenario.facts.filter(({ key }) => key.endsWith(".caemlyn-apartments"));
    const { value, reason } = run([...base.facts, ...rent]);
    expect(value("form-1040", "line.11a")).toBe(200_000 + 319_000 + 12_000);
    expect(reason("form-3801", "0.line.3_total_passive_income_or_loss")).toBe(PASSIVE_K1_GAP);
    expect(value("form-540", "line.17_ca_agi")).toBeUndefined();
  });

  it("names the Form 8582 stop instead of dropping another partnership's passive loss", () => {
    const k1 = cadsuaneScenario.facts.filter(({ key }) => key.startsWith("k1."));
    const { value, reason } = run([...base.facts, ...k1]);
    expect(value("form-1040", "line.11a")).toBeUndefined();
    expect(reason("form-1040", "line.11a")).toContain("Form 8582 cannot be figured");
    expect(reason("form-3801", "0.line.3_total_passive_income_or_loss")).toBe(PASSIVE_K1_GAP);
    expect(value("form-540", "line.17_ca_agi")).toBeUndefined();
  });

  it("a sale at a loss is a gap on Schedule D-1 when a part of the rental was kept", () => {
    const { reason, files } = run(inPart(soldAt(-10000, 60000)));
    expect(files("schedule-d-1")).toBe(true);
    expect(reason("form-540", "line.17_ca_agi")).toBeDefined();
  });

  it("gives no gain for a rental with any sale at a loss, unless it was sold whole", () => {
    const gains = californiaRentalGains(base.facts);
    expect(gains.amounts).toEqual([{ key: RENTAL.key, ordinary: 0, total: 344000 }]);
    const atALoss = soldAt(-10000, 60000);
    expect(californiaRentalGains(inPart(atALoss)).amounts).toEqual([]);
    expect(californiaRentalGains(atALoss).amounts[0]?.total).toBe(50000);
    expect(californiaRentalGains(base.facts.filter((fact) => !isSale(fact))).amounts).toEqual([]);
  });
});
