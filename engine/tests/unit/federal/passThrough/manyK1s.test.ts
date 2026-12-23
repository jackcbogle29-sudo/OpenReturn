/*
 * More Schedules K-1 than one page holds: "attach a continuation sheet using
 * the same format ... be sure to complete the 'Totals' columns"
 * (irs-1040se-inst-2025::sec::parts-ii-and-iii::b01) and "attach copies of the
 * applicable pages of Form 8582" (irs-8582-inst-2025::sec::line-3::b01). Single,
 * Florida, wages of 500,000; made-up entities. Every amount is worked by hand
 * in the comment next to it.
 */

import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { evaluateForm } from "../../../../src/engine.js";
import {
  isK1FactKey,
  isK1HoldingFactKey,
  isW2FactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  RENTAL_KEYS,
  type K1Box,
  type K1HoldingFactValue,
  type RentalFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import type { EvaluatedScenario } from "../../../../src/index.js";
import { catalog, getFormSpec } from "../../../../src/registry.js";
import { renderFormCopies } from "../../../../src/render/renderCopies.js";
import { blankPdfPath } from "../../../helpers/formPaths.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";

const harness = scenarioHarness(base);

const own = base.facts
  .filter(({ key }) => !isK1FactKey(key) && !isK1HoldingFactKey(key))
  .map((fact) =>
    isW2FactKey(fact.key)
      ? { ...fact, value: { ...(fact.value as W2FactValue), box1: 500000, box5: 500000 } }
      : fact,
  );

const ein = (index: number) => `00-00080${String(index).padStart(2, "0")}`;

/* A limited partner's K-1 and her answers: she works in none of them. */
function partnership(index: number, boxes: K1Box[]): TaxFactRow[] {
  const id = `fund-${index}`;
  const holding: K1HoldingFactValue = {
    owner: "taxpayer",
    materiallyParticipated: false,
    netIncomeSource: "none",
    allInvestmentAtRisk: true,
    partnershipBasisAtStart: 80000,
  };
  return [
    harness.row("k1", makePartnershipK1FactKey(id), {
      form: "1065",
      entityName: `Harbor Fund ${index} LP`,
      entityEin: ein(index),
      partnerType: "limited",
      boxes,
    }),
    harness.row("k1", makeK1HoldingFactKey(id), holding),
  ];
}

const box1 = (amounts: number[]) =>
  amounts.flatMap((amount, index) => partnership(index + 1, [{ box: "1", amount }]));

const evaluate = (facts: TaxFactRow[]) => harness.evaluate([...own, ...facts]);

/* A line of a later copy, evaluated as render/renderCopies.ts does. */
function laterCopy({ filingInfo, ctx, forms }: EvaluatedScenario, formId: string, index: number) {
  const others = [...forms].filter(([id]) => id !== formId);
  const { fields } = evaluateForm(
    formId,
    { ...ctx, filingInfo: getFormSpec(formId).copies?.select(filingInfo, index) },
    catalog,
    {
      fieldResults: new Map(
        others.flatMap(([, form]) => form.fields.map((each) => [each.fieldId, each.result])),
      ),
      formMustFiles: new Map([...forms].map(([id, form]) => [id, form.mustFile])),
      settling: true,
    },
  );
  return (id: string) => {
    const found = fields.find((each) => each.fieldId === `${formId}.${id}`)?.result;
    return found?.ok ? found.value : undefined;
  };
}

async function pagesOf(result: EvaluatedScenario, formId: string): Promise<number> {
  const spec = getFormSpec(formId);
  const { pdfBytes } = await renderFormCopies({
    spec,
    form: result.forms.get(formId)!,
    ctx: result.ctx,
    catalog,
    blankPdfBytes: await readFile(blankPdfPath({ relativeDir: spec.relativeDir, taxYear: 2025 })),
    forms: result.forms,
  });
  return (await PDFDocument.load(pdfBytes)).getPageCount();
}

describe("a K-1 with nothing for Schedule E", () => {
  it("six funds with $100 of interest each: no Schedule E, and AGI has the $600", () => {
    const run = evaluate(
      [1, 2, 3, 4, 5, 6].flatMap((index) => partnership(index, [{ box: "5", amount: 100 }])),
    );
    expect(run.files("schedule-e")).toBe(false);
    expect(run.value("form-1040", "line.2b")).toBe(600);
    expect(run.value("form-1040", "line.11a")).toBe(500600);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  it("takes no row next to one with a row, and line 32 is that one's income", () => {
    const run = evaluate([
      ...partnership(1, [{ box: "5", amount: 100 }]),
      ...partnership(2, [{ box: "1", amount: 7000 }]),
    ]);
    expect(run.value("schedule-e", "1.line.28_row_a_col_a_name")).toBe("Harbor Fund 2 LP");
    expect(run.value("schedule-e", "1.line.28_row_b_col_a_name")).toBeUndefined();
    expect(run.value("schedule-e", "1.line.32_total_partnership_s_corp_income")).toBe(7000);
    expect(run.value("form-1040", "line.11a")).toBe(507100);
  });

  it("an S corporation that paid a distribution keeps its row: column (e) is checked", () => {
    const sCorporation = (boxes: K1Box[]) => [
      harness.row("k1", makeSCorporationK1FactKey("quay"), {
        form: "1120-S",
        entityName: "Quayside Chandlers, Inc.",
        entityEin: "00-0008120",
        sharesAtStart: 100,
        sharesAtEnd: 100,
        boxes,
      }),
      harness.row("k1", makeK1HoldingFactKey("quay"), {
        owner: "taxpayer",
        materiallyParticipated: true,
        allInvestmentAtRisk: true,
        stockBasisAtStart: 20000,
      }),
    ];
    const interest = { box: "4", amount: 100 };
    const paid = evaluate(sCorporation([interest, { box: "16", code: "D", amount: 5000 }]));
    expect(paid.value("schedule-e", "1.line.28_row_a_col_a_name")).toBe("Quayside Chandlers, Inc.");
    expect(paid.value("schedule-e", "1.line.28_row_a_col_e_basis_computation_required")).toBe(true);
    expect(evaluate(sCorporation([interest])).files("schedule-e")).toBe(false);
  });
});

describe("line 28 on a second sheet", () => {
  /*
   * Income 1,000 + 2,000 + 3,000 + 4,000 = 10,000 against a 20,000 loss: Form
   * 8582 line 3 is −10,000, so 10,000 of the loss is allowed and 10,000 carries.
   */
  const run = evaluate(box1([1000, 2000, 3000, 4000, -20000]));
  const second = laterCopy(run.result, "schedule-e", 1);

  it("the first sheet holds four rows and the totals of all five", () => {
    expect(run.value("schedule-e", "1.line.28_row_d_col_a_name")).toBe("Harbor Fund 4 LP");
    expect(run.value("schedule-e", "1.line.29a_totals_col_h")).toBe(10000);
    expect(run.value("schedule-e", "1.line.29b_totals_col_g")).toBe(10000);
    expect(run.value("schedule-e", "1.line.32_total_partnership_s_corp_income")).toBe(0);
    expect(run.value("form-1040", "line.11a")).toBe(500000);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  it("the fifth K-1 is row A of the second sheet, and nothing else is on it", () => {
    expect(second("1.header.name")).toBe("Cadsuane Melaidhrin");
    expect(second("1.line.28_row_a_col_a_name")).toBe("Harbor Fund 5 LP");
    expect(second("1.line.28_row_a_col_b_entity_type")).toBe("P");
    expect(second("1.line.28_row_a_col_d_ein")).toBe("00-0008005");
    expect(second("1.line.28_row_a_col_g_passive_loss_allowed")).toBe(10000);
    expect(second("1.line.28_row_b_col_a_name")).toBeUndefined();
    expect(second("1.line.33_row_a_col_a_name")).toBeUndefined();
  });

  it("Form 8582 names the row and its sheet, and carries 10,000", () => {
    expect(run.value("form-8582", "1.part7.row_1_form_or_schedule")).toBe(
      "Sch E, line 28A, sheet 2",
    );
    expect(run.value("form-8582", "1.part7.row_1_col_c_unallowed_loss")).toBe(10000);
    expect(run.value("form-8582", "1.part8.row_1_col_c_allowed_loss")).toBe(10000);
  });

  it("prints one more page 2 of Schedule E, and no more of Form 8582 (five rows fit)", async () => {
    expect(await pagesOf(run.result, "schedule-e")).toBe(3);
    expect(await pagesOf(run.result, "form-8582")).toBe(3);
  });
});

describe("line 33 on a second sheet", () => {
  it("three trusts with 1,000, 2,000 and 3,000 in box 5: line 37 is 6,000", async () => {
    const run = evaluate(
      [1000, 2000, 3000].map((amount, index) =>
        harness.row("k1", makeTrustK1FactKey(`trust-${index + 1}`), {
          form: "1041",
          entityName: `Lantern Trust ${index + 1}`,
          entityEin: ein(41 + index),
          boxes: [{ box: "5", amount }],
        }),
      ),
    );
    const second = laterCopy(run.result, "schedule-e", 1);
    expect(run.value("schedule-e", "1.line.33_row_b_col_f_other_income")).toBe(2000);
    expect(run.value("schedule-e", "1.line.34a_totals_col_f")).toBe(6000);
    expect(run.value("schedule-e", "1.line.37_total_estate_trust_income")).toBe(6000);
    expect(run.value("form-1040", "line.11a")).toBe(506000);
    expect(second("1.line.33_row_a_col_a_name")).toBe("Lantern Trust 3");
    expect(second("1.line.33_row_a_col_f_other_income")).toBe(3000);
    expect(await pagesOf(run.result, "schedule-e")).toBe(3);
  });
});

describe("Form 8582 Parts V, VII and VIII on a second copy", () => {
  /*
   * Seven losses of 1,000 and one income of 3,000: line 3 is −4,000, so 3,000
   * of the 7,000 is allowed. Part VII: each ratio 0.14286 (the last 0.14284),
   * 571 unallowed each (the last 4,000 − 6 × 571 = 574), so 429 allowed each
   * (the last 426), 6 × 429 + 426 = 3,000.
   */
  const run = evaluate(box1([...Array.from({ length: 7 }, () => -1000), 3000]));
  const second = laterCopy(run.result, "form-8582", 1);

  it("the totals on the first copy take all eight activities", () => {
    expect(run.value("form-8582", "0.line.2a_other_net_income")).toBe(3000);
    expect(run.value("form-8582", "0.line.2b_other_net_loss")).toBe(7000);
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-4000);
    expect(run.value("form-8582", "1.part7.total_col_a_loss")).toBe(7000);
    expect(run.value("form-8582", "1.part7.total_col_c_unallowed_loss")).toBe(4000);
    expect(run.value("form-8582", "1.part8.total_col_c_allowed_loss")).toBe(3000);
    expect(run.value("schedule-e", "1.line.29b_totals_col_g")).toBe(3000);
    expect(run.value("form-1040", "line.11a")).toBe(500000);
  });

  it("the second copy holds rows 6 to 8 of Part V and rows 6 and 7 of Parts VII and VIII", () => {
    expect(second("1.part5.row_1_name")).toBe("Harbor Fund 6 LP");
    expect(second("1.part5.row_3_col_a_net_income")).toBe(3000);
    expect(second("1.part5.row_4_name")).toBeUndefined();
    expect(second("1.part7.row_1_col_c_unallowed_loss")).toBe(571);
    expect(second("1.part7.row_2_col_b_ratio")).toBe("0.14284");
    expect(second("1.part7.row_2_col_c_unallowed_loss")).toBe(574);
    expect(second("1.part8.row_2_col_c_allowed_loss")).toBe(426);
    expect(second("1.part8.row_2_form_or_schedule")).toBe("Sch E, line 28C, sheet 2");
    expect(second("1.part8.row_3_name")).toBeUndefined();
  });

  it("prints page 2 once more: Part IV and Part IX need no second copy", async () => {
    expect(await pagesOf(run.result, "form-8582")).toBe(4);
  });
});

describe("Form 8582 Part IV on a second copy", () => {
  /*
   * Six rentals with active participation, each 10,000 of rent and 14,000 of
   * costs: −24,000. Line 6 is the wages.
   */
  const rental = (index: number): RentalFactValue => ({
    propertyType: "single_family",
    address: { street: `${index} Pier Lane`, city: "Tampa", state: "FL", zip: "33602" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { taxes: 14000 },
    activeParticipation: true,
    allInvestmentAtRisk: true,
    priorYearUnallowedLoss: 0,
    qualifiedBusiness: false,
  });
  const facts = [
    ...[1, 2, 3, 4, 5, 6].map((index) =>
      harness.row("rental", makeRentalFactKey(`pier-${index}`), rental(index)),
    ),
    harness.row("rental", RENTAL_KEYS.realEstateProfessional, false),
    harness.row("rental", RENTAL_KEYS.paymentsRequire1099, false),
  ];

  it("at 500,000 of wages nothing is allowed; the sixth rental is on the copies of both pages", async () => {
    const run = evaluate(facts);
    const second = laterCopy(run.result, "form-8582", 1);
    expect(run.value("form-8582", "0.line.1d_rental_combined")).toBe(-24000);
    expect(run.value("form-8582", "0.line.9_special_allowance")).toBe(0);
    expect(run.value("form-1040", "line.11a")).toBe(500000);
    expect(second("0.part4.row_1_name")).toBe("6 Pier Lane, Tampa, FL 33602");
    expect(second("0.part4.row_1_col_e_loss")).toBe(4000);
    expect(second("1.part8.row_1_col_b_unallowed_loss")).toBe(4000);
    // The form's three pages, then pages 1 and 2 again.
    expect(await pagesOf(run.result, "form-8582")).toBe(5);
  });

  it("at 90,000 of wages all 24,000 is allowed: Part VI lists six, Parts VII and VIII none", async () => {
    const lower = own.map((fact) =>
      isW2FactKey(fact.key)
        ? { ...fact, value: { ...(fact.value as W2FactValue), box1: 90000, box5: 90000 } }
        : fact,
    );
    const run = harness.evaluate([...lower, ...facts]);
    const second = laterCopy(run.result, "form-8582", 1);
    // Line 7: 150,000 − 90,000 = 60,000; line 8: 25,000 at most; line 9: 24,000.
    expect(run.value("form-8582", "0.line.9_special_allowance")).toBe(24000);
    expect(run.value("form-1040", "line.11a")).toBe(66000);
    expect(second("1.part6.row_1_col_c_special_allowance")).toBe(4000);
    expect(second("1.part7.row_1_name")).toBeUndefined();
    expect(await pagesOf(run.result, "form-8582")).toBe(5);
  });
});
