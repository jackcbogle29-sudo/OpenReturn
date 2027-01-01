/* Whole returns with Form 8958 items. Only the filer's W-2 is a document. */
import { describe, expect, it } from "vitest";
import {
  CA_DEPENDENT_OF_ANOTHER_KEYS,
  CA_FILING_STATUS_KEY,
  CA_RENTERS_CREDIT_KEY,
  CA_SEPARATE_RETURN_SPOUSE_KEYS,
  COMMUNITY_PROPERTY_KEYS,
  RDP_PARTNER_CALIFORNIA_KEY,
  RDP_PARTNER_RETURN_KEY,
  SPOUSE_KEYS,
  makeCommunityPropertyItemFactKey as item,
  makeInterestFactKey,
  makeW2FactKey,
  type CommunityPropertyItemFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs, readyToFile } from "../../../../src/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { careaneScenario as base } from "../../../scenarios/synthetic/careane/index.js";

const spousePay = item("spouse-pay");
const interestKey = makeInterestFactKey("savings");
const pay = (owner: "taxpayer" | "spouse", amount: number): CommunityPropertyItemFactValue => ({
  description: owner + " pay",
  line: "wages",
  owner,
  amount,
  basis: "community",
  federalWithholding: amount / 10,
});

const interest = (
  owner: "taxpayer" | "spouse",
  amount: number,
  basis: "community" | "separate_property",
): CommunityPropertyItemFactValue => ({
  description: owner + " savings",
  line: "interest",
  owner,
  amount,
  basis,
});

const separateInterest = (amount: number) => ({
  [interestKey]: { payerName: "Savings", box1: amount },
  [item("own-interest")]: interest("taxpayer", amount, "separate_property"),
});

type StateReturn = "540" | "540nr" | "540-2ez" | "none";

function evaluate(state: StateReturn, answers: Record<string, unknown> = {}) {
  const tx = state === "none" || state === "540nr";
  const domicile = tx ? "TX" : "CA";
  const single = state === "540-2ez" || CA_FILING_STATUS_KEY in answers;
  const w2 = makeW2FactKey("clinic");
  const changes: Record<string, unknown> = {
    "identity.address.state": domicile,
    "identity.address.city": tx ? "El Paso" : "Sacramento",
    "identity.address.zip": tx ? "79924" : "95814",
    "identity.address.county": tx ? "El Paso" : "Sacramento",
    [SPOUSE_KEYS.dob]: "02/02/1972",
    [CA_SEPARATE_RETURN_SPOUSE_KEYS.spouseItemizes]: false,
    [CA_DEPENDENT_OF_ANOTHER_KEYS.taxpayer]: false,
    "health_coverage.full_year_mec": true,
    "use_tax.owed_amount": 0,
    [w2]: {
      owner: "taxpayer",
      employerName: "Clinic",
      box1: 60000,
      box2: 6000,
      box3: 60000,
      box4: 3720,
      box5: 60000,
      box6: 870,
      ...(state === "none" ? {} : { box15: "CA", box16: 60000, box17: 2000 }),
    },
    [COMMUNITY_PROPERTY_KEYS.domicileState]: domicile,
    ...(state === "540-2ez"
      ? {
          [COMMUNITY_PROPERTY_KEYS.marriedDuringYear]: true,
          [CA_RENTERS_CREDIT_KEY]: { paidRentHalfYear: false },
        }
      : {}),
    [item("own-pay")]: pay("taxpayer", 60000),
    [spousePay]: pay("spouse", 120000),
    ...answers,
  };
  const facts: TaxFactRow[] = base.facts.filter(
    (row) => ["identity", "filing_status"].includes(row.category) && !(row.key in changes),
  );
  for (const [key, value] of Object.entries(changes)) {
    facts.push({
      ...base.facts[0]!,
      id: "f-" + key,
      key,
      value,
      sourceNote: "Synthetic shared pay",
      category: key === w2 ? "wages" : key === interestKey ? "investment_income" : "other",
    });
  }
  const choices = {
    "decisions.scope.has_reportable_sales": false,
    "decisions.scope.filing_status": single ? "single" : "married_filing_separately",
    "decisions.scope.ca_residency": tx ? "non_resident" : "full_year",
    "decisions.scope.must_file_ca_540": state === "540",
    "decisions.scope.must_file_540nr": state === "540nr",
    "decisions.scope.must_file_540_2ez": state === "540-2ez",
    "decisions.scope.use_tax_zero_reason": "no_use_tax_owed",
    "decisions.scope.mailing_same_as_principal_residence": true,
    "decisions.refund.refund_full_overpayment_ca": true,
  };
  const decisions = base.decisions.filter((row) => !(row.decisionKey in choices));
  for (const [key, decision] of Object.entries(choices)) {
    decisions.push(
      decisionRow({ userId: base.userId, taxYear: base.taxYear, key, decision, rationale: "Test" }),
    );
  }
  const result = evaluateScenario({
    filing: { id: "shared-pay", taxYear: base.taxYear },
    facts,
    decisions,
    authEmail: null,
  });
  const pending = pendingInputs(result);
  const field = (id: string) =>
    result.forms.get(id.split(".")[0]!)?.fields.find((entry) => entry.fieldId === id)?.result;
  const line = (number: string) => field("form-1040.line." + number);
  const files = (formId: string) => result.forms.get(formId)?.mustFile;
  return { pending, ready: readyToFile(pending), field, line, files };
}

const amount = (value: number) => expect.objectContaining({ ok: true, value });

describe("the return follows Form 8958's division of wages", () => {
  it("tests the filer's share for net investment income tax but only own Medicare wages for Form 8959", () => {
    const run = evaluate("540", {
      [spousePay]: pay("spouse", 300000),
      ...separateInterest(5000),
    });
    /*
     * IRC 1411(a),(b): 3.8% of the lesser of $5,000 and $185,000 - $125,000.
     * 2025 1040 Tax Computation Worksheet C: $169,250 x .24 - $7,153 = $33,467.
     */
    expect(run.line("1a")).toEqual(amount(180000));
    expect(run.line("11a")).toEqual(amount(185000));
    expect(run.files("form-8959")).toMatchObject({ ok: true, value: false });
    expect(run.line("16")).toEqual(amount(33467));
    expect(run.line("24")).toEqual(amount(33657));
    expect(run.files("form-8960")).toMatchObject({ ok: true, value: true });
    expect(run.field("form-8960.0.line.17")).toEqual(amount(190));
    expect(run.field("schedule-2.0.line.12_net_investment_income_tax")).toEqual(amount(190));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });

  it.each([
    ["540", "line.71_ca_income_tax_withheld", 120000, 11255, "line.78_total_payments"],
    ["540", "line.71_ca_income_tax_withheld", 60000, 5075, "line.78_total_payments"],
    ["540nr", "2.line.81_ca_income_tax_withheld", 120000, 11255, "2.line.88_total_payments"],
    ["540-2ez", "1.line.22_total_tax_withheld", 60000, 5075, "1.line.25_total_payments"],
  ] as const)(
    "names the missing California allocation on %s %s with spouse pay of %i",
    (state, id, spouse, tax, total) => {
      const run = evaluate(state, { [spousePay]: pay("spouse", spouse) });
      expect(run.files("form-" + state)).toMatchObject({ ok: true, value: true });
      expect(run.line("24")).toEqual(amount(tax));
      expect(run.pending.pendingFacts).not.toContain(spousePay);
      expect(run.field("form-" + state + "." + id)).toMatchObject({
        unsupported: true,
        reason: expect.stringContaining("does not divide the California tax withheld"),
      });
      expect(run.field("form-" + state + "." + total)).toMatchObject({ ok: false });
      // readyToFile counts pending answers only. The named CPA gap above is separate.
      if (state !== "540nr") expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    },
  );

  it("keeps total income, AGI and tax blank while the community portion is missing", () => {
    const run = evaluate("none", {
      [spousePay]: { ...pay("spouse", 120000), basis: "part_community" },
    });
    expect(run.pending.pendingFacts).toEqual([spousePay]);
    expect(run.ready).toBe(false);
    for (const number of ["1a", "1z", "9", "11a", "24"]) {
      expect(run.line(number), "1040 line " + number).toMatchObject({
        ok: false,
        reason: expect.stringContaining("binding returned undefined"),
      });
    }
  });

  it("does not add an empty Schedule 2 when the spouse's whole pay would cross the threshold", () => {
    const run = evaluate("none", {
      [interestKey]: { payerName: "Savings", box1: 12 },
      [item("own-interest")]: interest("taxpayer", 12, "community"),
      [item("spouse-interest")]: interest("spouse", 12, "community"),
    });
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    expect(run.line("11a")).toEqual(amount(90012));
    expect(run.line("24")).toEqual(amount(11255));
    expect(run.files("form-8960")).toMatchObject({ ok: true, value: false });
    expect(run.files("schedule-2")).toMatchObject({ ok: true, value: false });
  });

  it.each([false, true])(
    "does not count separate wages or stop withholding (living apart: %s)",
    (apart) => {
      const run = evaluate("540", {
        [COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules]: apart,
        [SPOUSE_KEYS.livedApartAllYear]: apart,
        [SPOUSE_KEYS.livedApartLastSixMonths]: apart,
        [item("own-pay")]: { ...pay("taxpayer", 60000), basis: apart ? "community" : "separate" },
        [spousePay]: { ...pay("spouse", 300000), basis: apart ? "community" : "separate" },
        ...separateInterest(5000),
      });
      expect(run.files("form-8960")).toMatchObject({ ok: true, value: false });
      expect(run.files("schedule-2")).toMatchObject({ ok: true, value: false });
      expect(run.line("24")).toEqual(amount(5755));
      expect(run.line("1a")).toEqual(amount(60000));
      expect(run.field("form-540.line.71_ca_income_tax_withheld")).toEqual(amount(2000));
    },
  );

  it("uses each rounded share when two odd wage items put AGI just over the limit", () => {
    const run = evaluate("540", {
      [spousePay]: pay("spouse", 90001),
      [item("second-job")]: pay("spouse", 90001),
      ...separateInterest(4999),
    });
    // Each $45,000.50 share prints as $45,001 on Form 8958.
    expect(run.line("11a")).toEqual(amount(125001));
    expect(run.files("form-8960")).toMatchObject({ ok: true, value: true });
    expect(run.field("form-8960.0.line.15")).toEqual(amount(1));
  });

  it("combines the partners' withholding on a joint California return", () => {
    const run = evaluate("540", {
      [CA_FILING_STATUS_KEY]: "married_filing_jointly",
      [RDP_PARTNER_RETURN_KEY]: {
        adjustedGrossIncome: 90000,
        lines: { "1a": 90000 },
        dependentsClaimed: 0,
      },
      [RDP_PARTNER_CALIFORNIA_KEY]: {
        stateWages: 120000,
        californiaWithholding: 3000,
        estimatedAndOtherPayments: 0,
        scheduleCa: { subtractions: {}, additions: {} },
        itemizedDeductions: "none",
      },
    });
    expect(run.line("1a")).toEqual(amount(90000));
    expect(run.field("form-540.line.71_ca_income_tax_withheld")).toEqual(amount(5000));
  });
});
