/* Whole returns with Form 8958 items. Only the filer's W-2 is a document. */
import { describe, expect, it } from "vitest";
import {
  ADOPTION_KEYS,
  CA_DEPENDENT_OF_ANOTHER_KEYS,
  CA_FILING_STATUS_KEY,
  CA_RENTERS_CREDIT_KEY,
  CA_SEPARATE_RETURN_SPOUSE_KEYS,
  COMMUNITY_PROPERTY_KEYS,
  DEPENDENT_CARE_KEYS,
  FEDERAL_RETURN_KEYS,
  OTHER_INCOME_KEYS,
  RDP_PARTNER_CALIFORNIA_KEY,
  RDP_PARTNER_RETURN_KEY,
  SPOUSE_KEYS,
  makeCommunityPropertyItemFactKey as item,
  makeAdoptionChildFactKey,
  makeBusinessFactKey,
  makeEmployeeBusinessExpensesFactKey,
  makeInterestFactKey,
  makeRetirementDistributionFactKey,
  makeSocialSecurityFactKey,
  makeTipsFactKey,
  makeUncollectedWagesFactKey,
  makeW2FactKey,
  type CommunityPropertyItemFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { communityWagesInLine1a } from "../../../../src/federal/1040/communityProperty.js";
import { evaluateScenario, pendingInputs, readyToFile } from "../../../../src/index.js";
import type { FilingStatus } from "../../../../src/values.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { careaneScenario as base } from "../../../scenarios/synthetic/careane/index.js";

const benefits = makeSocialSecurityFactKey("ssa");
const ownPay = item("own-pay");
const w2 = makeW2FactKey("clinic");
const secondW2 = makeW2FactKey("second");
const thirdW2 = makeW2FactKey("third");
const tips = makeTipsFactKey("clinic");
const firm = makeUncollectedWagesFactKey("firm");
const plan = makeRetirementDistributionFactKey("plan", "code-8");
const household = FEDERAL_RETURN_KEYS.householdEmployeeWages;
const shop = makeBusinessFactKey("shop");
const spousePay = item("spouse-pay");
const interestKey = makeInterestFactKey("savings");
const child = makeAdoptionChildFactKey("kit");
const categories: Record<string, string> = {
  [w2]: "wages",
  [secondW2]: "wages",
  [thirdW2]: "wages",
  [tips]: "wages",
  [firm]: "wages",
  [plan]: "retirement",
  [benefits]: "retirement",
  [interestKey]: "investment_income",
  [shop]: "self_employment",
  [child]: "dependents",
};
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

function evaluate(
  state: StateReturn,
  answers: Record<string, unknown> = {},
  filingStatus?: FilingStatus,
) {
  const tx = state === "none" || state === "540nr";
  const domicile = tx ? "TX" : "CA";
  const single = state === "540-2ez" || CA_FILING_STATUS_KEY in answers;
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
    [ownPay]: pay("taxpayer", 60000),
    [spousePay]: pay("spouse", 120000),
    ...answers,
  };
  const facts: TaxFactRow[] = base.facts.filter(
    (row) => ["identity", "filing_status"].includes(row.category) && !(row.key in changes),
  );
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    facts.push({
      ...base.facts[0]!,
      id: "f-" + key,
      key,
      value,
      sourceNote: "Synthetic shared pay",
      category: categories[key] ?? "other",
    });
  }
  const choices = {
    // These tests exercise the existing allocation for a decided Form 8958.
    "decisions.scope.must_file_8958": true,
    "decisions.scope.has_reportable_sales": false,
    "decisions.scope.filing_status":
      filingStatus ?? (single ? "single" : "married_filing_separately"),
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
  return { pending, ready: readyToFile(pending), field, line, files, info: result.filingInfo };
}

const amount = (value: number) => expect.objectContaining({ ok: true, value });

function expectPayWaits(run: ReturnType<typeof evaluate>) {
  for (const number of ["1a", "1z", "9", "11a", "15", "16", "24", "25a", "25d", "33", "34", "37"]) {
    expect(run.line(number), "1040 line " + number).toMatchObject({
      ok: false,
      reason: expect.stringContaining("binding returned undefined"),
    });
  }
}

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

  it.each([0, 12000])(
    "waits for the community portion even with %i withheld",
    (federalWithholding) => {
      const run = evaluate("none", {
        [spousePay]: { ...pay("spouse", 120000), federalWithholding, basis: "part_community" },
      });
      expect(run.pending.pendingFacts).toEqual([spousePay]);
      expect(run.ready).toBe(false);
      expectPayWaits(run);
    },
  );

  it.each([
    ["540", 300000, 5000, undefined],
    ["none", 0, 0, { employerName: "Clinic", box1: 5000, box2: 500 }],
    ["540", 0, 140000, undefined],
  ] as const)(
    "checks the filer's W-2 before taking column B (%s, spouse %i, interest %i)",
    (state, spouse, savings, document) => {
      const answers = {
        [spousePay]: pay("spouse", spouse),
        ...(savings ? separateInterest(savings) : {}),
      };
      const run = evaluate(state, { ...answers, [w2]: document });
      expectPayWaits(run);
      expect(run.pending.pendingFacts).toEqual([ownPay]);
      expect(run.ready).toBe(false);
      if (savings === 140000) expect(run.files("form-8960")).toMatchObject({ value: true });

      // Supplying or correcting the one W-2 clears the question without a second pay item.
      const fixed = evaluate(state, answers);
      expect(fixed.ready, JSON.stringify(fixed.pending)).toBe(true);
      expect(fixed.line("1a")).toEqual(amount((60000 + spouse) / 2));
      expect(fixed.line("33")).toEqual(amount((60000 + spouse) / 20));
    },
  );

  it("waits on taxable benefits but keeps the known California split while a W-2 is short", () => {
    const facts = {
      [SPOUSE_KEYS.livedApartAllYear]: false,
      [benefits]: { payerName: "SSA", box3: 20000, box4: 0, box5: 20000 },
    };
    const run = evaluate("540", { ...facts, [ownPay]: pay("taxpayer", 70000) });
    expect(run.line("6a")).toEqual(amount(20000));
    expect(run.line("6b")).toMatchObject({ ok: false });
    expect(run.field("form-540.line.71_ca_income_tax_withheld")).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("does not divide the California tax withheld"),
    });

    // With the item corrected, the worksheet caps line 6b at 85% of benefits.
    const corrected = evaluate("540", facts);
    expect(corrected.line("6b")).toEqual(amount(17000));
    expect(corrected.pending.pendingFacts).not.toContain(ownPay);
  });

  it("keeps valid wages while the filer's withholding exceeds W-2 box 2", () => {
    const run = evaluate("none", {
      [ownPay]: { ...pay("taxpayer", 60000), federalWithholding: 15000 },
      [spousePay]: pay("spouse", 0),
    });
    expect(run.line("1a")).toEqual(amount(30000));
    expect(run.pending.pendingFacts).toEqual([ownPay]);
    expect(run.ready).toBe(false);
    for (const line of ["25a", "25d", "33"]) expect(run.line(line)).toMatchObject({ ok: false });
    const corrected = evaluate("none", { [spousePay]: pay("spouse", 0) });
    expect(corrected.ready, JSON.stringify(corrected.pending)).toBe(true);
    expect(corrected.line("33")).toEqual(amount(3000));
  });

  it("takes only column B without a W-2 when the filer earned no wages", () => {
    const run = evaluate("none", {
      [ownPay]: undefined,
      [w2]: undefined,
      [spousePay]: { ...pay("spouse", 120000), federalWithholding: 15000 },
    });
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("24")).toEqual(amount(5075));
    expect(run.line("25a")).toEqual(amount(7500));
    expect(run.line("33")).toEqual(amount(7500));
  });

  it("matches the W-2 to the total before rounding the two own items", () => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60001, box2: 6001 },
      [ownPay]: { ...pay("taxpayer", 30000.5), federalWithholding: 3000.5 },
      [item("own-second")]: { ...pay("taxpayer", 30000.5), federalWithholding: 3000.5 },
      [spousePay]: pay("spouse", 0),
    });
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    // Each printed share rounds down: $15,000.25 of pay and $1,500.25 of withholding.
    expect(run.line("1a")).toEqual(amount(30000));
    expect(run.line("25a")).toEqual(amount(3000));
  });

  it("uses allocated wages to choose Form 8995-A for a separate business", () => {
    const run = evaluate("540", {
      [spousePay]: pay("spouse", 600000),
      [shop]: {
        activity: "Bicycle repair",
        grossReceipts: 30000,
        sellsGoods: false,
        materiallyParticipated: true,
        specifiedService: false,
        w2WagesPaid: 0,
        qualifiedPropertyUbia: 0,
      },
    });
    /*
     * $330,000 + $30,000 - $2,119 (half the SE tax) - $15,750 = $342,131.
     * Above $247,300, IRC 199A(b)(2) limits the deduction to zero here.
     * Worksheet C: $342,131 x .35 - $30,452.75 = $89,293, plus $4,238 SE tax.
     */
    expect(run.files("form-8995-a")).toMatchObject({ ok: true, value: true });
    expect(run.files("form-8995")).toMatchObject({ ok: true, value: false });
    expect(run.line("13a")).toEqual(amount(0));
    expect(run.line("15")).toEqual(amount(342131));
    expect(run.line("24")).toEqual(amount(93531));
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

const untaxedAtSource = (wages: number) => ({ ...pay("taxpayer", wages), federalWithholding: 0 });
const extraPay = item("extra");

function expectPayGap(run: ReturnType<typeof evaluate>, reason: RegExp) {
  expect(run.pending.pendingFacts).not.toContain(ownPay);
  expect(run.pending.pendingFacts).not.toContain(extraPay);
  expect(run.line("1a")).toMatchObject({
    unsupported: true,
    reason: expect.stringMatching(reason),
  });
  for (const id of ["1z", "9", "11a", "24", "25a", "25d", "33", "34", "37"]) {
    expect(run.line(id), "1040 line " + id).toMatchObject({ ok: false });
  }
}

describe("Form 8958 matches all the pay reported on Form 1040", () => {
  it("keeps unreported tips on line 1c and counts them just once", () => {
    const run = evaluate("none", {
      [tips]: {
        employerName: "Clinic",
        employerEin: "00-0000001",
        tipsReceived: 4000,
        tipsReported: 0,
      },
      [extraPay]: untaxedAtSource(4000),
      [spousePay]: pay("spouse", 0),
    });
    expect(run.line("1a")).toEqual(amount(28000));
    expect(run.line("1c")).toEqual(amount(4000));
    expect(run.line("11a")).toEqual(amount(32000));
    // MFS tax table on $16,250, plus Form 4137 on all $4,000 at 6.2% and 1.45%.
    expect(run.line("16")).toEqual(amount(1715));
    expect(run.line("24")).toEqual(amount(2021));
    expect(run.pending.pendingFacts).not.toContain(extraPay);
    expect(communityWagesInLine1a(run.info)).toBe(-32000);
  });

  it.each([
    ["1b", household, 3000],
    ["1d", FEDERAL_RETURN_KEYS.medicaidWaiverPayments, 3000],
    [
      "1g",
      firm,
      {
        firmName: "Firm",
        firmTin: "00-0000002",
        reasonCode: "G",
        received1099: false,
        wages: 3000,
      },
    ],
    [
      "1h_amount",
      plan,
      { payerName: "Plan", box1: 3000, box2a: 3000, box7: "8", box7IraSepSimple: false },
    ],
  ] as const)("shares line %s without asking for another W-2", (line, key, value) => {
    const run = evaluate("none", {
      [key]: value,
      [extraPay]: untaxedAtSource(3000),
      [spousePay]: pay("spouse", 0),
    });
    expect(run.line("1a")).toEqual(amount(28500));
    expect(run.line(line)).toEqual(amount(3000));
    expect(run.line("11a")).toEqual(amount(31500));
    expect(run.pending.pendingFacts).not.toContain(extraPay);
    if (line === "1b") expect(run.line("24")).toEqual(amount(1655));
  });

  it.each([false, true])("leaves undivided household pay with the earner (apart: %s)", (apart) => {
    const basis = apart ? "community" : "separate";
    const run = evaluate("none", {
      [COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules]: apart,
      [SPOUSE_KEYS.livedApartAllYear]: apart,
      [SPOUSE_KEYS.livedApartLastSixMonths]: apart,
      [ownPay]: { ...pay("taxpayer", 60000), basis },
      [spousePay]: { ...pay("spouse", 120000), basis },
      [household]: 3000,
      [extraPay]: { ...untaxedAtSource(3000), basis },
    });
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("11a")).toEqual(amount(63000));
    expect(run.line("25a")).toEqual(amount(6000));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });

  it("allocates wages without any W-2, keeping the full household pay as earned income", () => {
    const run = evaluate("none", {
      [w2]: undefined,
      [household]: 3000,
      [ownPay]: untaxedAtSource(3000),
    });
    expect(run.line("1a")).toEqual(amount(58500));
    expect(run.line("11a")).toEqual(amount(61500));
    expect(run.line("25a")).toEqual(amount(6000));
    expect(communityWagesInLine1a(run.info)).toBe(58500);
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });

  it("names the limit if column B would make line 1a negative", () => {
    const run = evaluate("none", {
      [w2]: undefined,
      [household]: 3000,
      [ownPay]: untaxedAtSource(3000),
      [spousePay]: pay("spouse", 0),
    });
    expectPayGap(run, /negative|below zero/i);
  });

  const clinic = { employerName: "Clinic", box1: 60000, box2: 6000 };
  const care = (expenses: number) => ({
    [w2]: { ...clinic, box10: 5000 },
    [DEPENDENT_CARE_KEYS.expensesIncurred]: expenses,
    [DEPENDENT_CARE_KEYS.planExclusionLimit]: 5000,
    [DEPENDENT_CARE_KEYS.benefitsForfeited]: 0,
    [DEPENDENT_CARE_KEYS.benefitsGracePeriodCarryover]: 0,
  });
  const adoption = (benefit: number) => ({
    [w2]: { ...clinic, box12: [{ code: "T", amount: benefit }] },
    [child]: { firstName: "Kit", lastName: "Test", birthYear: 2022, finalYear: 2025 },
    [ADOPTION_KEYS.creditCarryforward]: 0,
  });

  it.each([
    ["1e", 0, care(5000), 7778],
    ["1e", 2000, care(3000), 8218],
    ["1f", 0, adoption(5000), 7778],
    ["1f", 2000, adoption(19280), 8218],
  ] as const)(
    "splits covered W-2 wages with line %s benefits of %i taxable dollars",
    (line, taxable, facts, tax) => {
      const run = evaluate(
        "none",
        { ...facts, [SPOUSE_KEYS.livedApartLastSixMonths]: true },
        "head_of_household",
      );
      // Half the combined wages and withholding. 2025 HOH tax table at $66,375 or $68,375.
      expect(run.line("1a")).toEqual(amount(90000));
      const source = line === "1e" ? "form-2441.1.line.26" : "form-8839.1.line.31";
      expect(run.field(source + "_taxable_benefits")).toEqual(amount(taxable));
      if (taxable) expect(run.line(line)).toEqual(amount(taxable));
      expect(run.line("1z")).toEqual(amount(90000 + taxable));
      expect(run.line("24")).toEqual(amount(tax));
      expect(run.line("25a")).toEqual(amount(9000));
      expect(run.line("35a")).toEqual(amount(9000 - tax));
    },
  );

  it.each([
    ["1e", { box10: 3000 }],
    ["1f", { box12: [{ code: "T", amount: 3000 }] }],
  ] as const)("names line %s when the benefits need the rest of the return", (line, boxes) => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000, box2: 6000, ...boxes },
      [extraPay]: untaxedAtSource(3000),
    });
    expectPayGap(run, new RegExp(line));
  });

  it("names line 1h when a corrective distribution has no determined taxable amount", () => {
    const run = evaluate("none", {
      [plan]: {
        payerName: "Plan",
        box1: 3000,
        box2b: { taxableAmountNotDetermined: true },
        box7: "8",
        box7IraSepSimple: false,
      },
      [extraPay]: untaxedAtSource(3000),
    });
    expectPayGap(run, /1h/);
  });

  it("leaves the W-2 alone when dependent care benefits do not affect an allocation", () => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000, box2: 6000, box10: 3000 },
      [ownPay]: { ...pay("taxpayer", 60000), basis: "separate" },
      [spousePay]: undefined,
    });
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("25a")).toEqual(amount(6000));
  });

  it("does not replace a W-2 box 11 question with column B", () => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000, box2: 6000, box11: 1000 },
    });
    expect(run.pending.pendingFacts).toContain(OTHER_INCOME_KEYS.nonqualifiedPensionInW2Box1);
    expect(run.pending.pendingFacts).not.toContain(ownPay);
    expectPayWaits(run);
  });

  it("keeps the employee expense reimbursement and waits for an unanswered mileage question", () => {
    const key = makeEmployeeBusinessExpensesFactKey("official");
    const expenses = {
      owner: "taxpayer",
      occupation: "Official",
      qualification: "fee_basis_official",
      otherExpenses: 500,
      reimbursements: { otherThanMeals: 700 },
    };
    const facts = { [w2]: undefined, [ownPay]: undefined };
    const waiting = evaluate("none", {
      ...facts,
      [key]: {
        ...expenses,
        vehicles: [
          {
            ownership: "owned",
            method: "standard_mileage",
            placedInService: "2024-01-01",
            totalMiles: 10000,
            businessMiles: 2000,
          },
        ],
      },
    });
    expect(waiting.pending.pendingFacts).toContain(key);
    expectPayWaits(waiting);
    const run = evaluate("none", { ...facts, [key]: expenses });
    expect(run.line("1a")).toEqual(amount(60200));
    expect(communityWagesInLine1a(run.info)).toBe(60000);
  });

  it("includes shared household pay when checking the investment tax threshold", () => {
    const run = evaluate("540", {
      [household]: 3000,
      [extraPay]: untaxedAtSource(3000),
      [w2]: { employerName: "Clinic", box1: 63000, box2: 6000 },
      [spousePay]: pay("spouse", 180000),
      ...separateInterest(1500),
    });
    /*
     * $121,500 in column B + $3,000 unsplit wages + $1,500 separate interest.
     * The W-2 alone covers the items, but omitting line 1b from the bound misses $38.
     */
    expect(run.line("11a")).toEqual(amount(126000));
    expect(run.field("form-8960.0.line.17")).toEqual(amount(38));
  });
});

describe("Form 8958 keeps cents until the own items have been matched", () => {
  const own = { ...pay("taxpayer", 30001), federalWithholding: 3001 };
  const document = { employerName: "Clinic", box1: 30000.6, box2: 3000.6 };

  it.each([
    [2, 90002, 9002, 60001],
    [3, 105003, 10503, 90002],
  ])("accepts %i W-2s stated in whole dollars", (count, wages, withheld, earned) => {
    const run = evaluate("none", {
      [w2]: document,
      [secondW2]: { ...document, employerName: "Second" },
      [ownPay]: own,
      [extraPay]: own,
      ...(count === 3
        ? { [thirdW2]: { ...document, employerName: "Third" }, [item("third")]: own }
        : {}),
    });
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    expect(run.line("1a")).toEqual(amount(wages));
    expect(run.line("25a")).toEqual(amount(withheld));
    expect(wages - communityWagesInLine1a(run.info)).toBe(earned);
  });

  it("matches the exact tips even when Form 4137 subtracts two rounded numbers", () => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000.5, box2: 6000, box3: 59000, box7: 1000.55 },
      [ownPay]: { ...pay("taxpayer", 60001), federalWithholding: 6000 },
      [tips]: {
        employerName: "Clinic",
        employerEin: "00-0000001",
        tipsReceived: 4000.45,
        tipsReported: 1000.55,
      },
      [extraPay]: untaxedAtSource(3000),
      [spousePay]: pay("spouse", 0),
    });
    /*
     * Net tips $2,999.90. Papers total $63,000.40, within $1 of $63,001.
     * Form 4137 prints $4,000 - $1,001. Column B prints $30,001 + $1,500.
     */
    expect(run.line("1c")).toEqual(amount(2999));
    expect(run.line("1a")).toEqual(amount(28502));
    expect(run.line("11a")).toEqual(amount(31501));
    expect(communityWagesInLine1a(run.info)).toBe(-31499);
  });

  it.each([
    [
      "1g",
      firm,
      {
        firmName: "Firm",
        firmTin: "00-0000002",
        reasonCode: "G",
        received1099: false,
        wages: 3000.5,
      },
    ],
    [
      "1h_amount",
      plan,
      { payerName: "Plan", box1: 3000.5, box2a: 3000.5, box7: "8", box7IraSepSimple: false },
    ],
  ] as const)("does not let rounded line %s conceal a 101-cent shortfall", (line, key, value) => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000.49, box2: 6000 },
      [ownPay]: { ...pay("taxpayer", 60001), federalWithholding: 6000 },
      [key]: value,
      [extraPay]: untaxedAtSource(3001),
    });
    expect(run.line(line)).toEqual(amount(3001));
    expect(run.pending.pendingFacts).toEqual(expect.arrayContaining([ownPay, extraPay]));
    expectPayWaits(run);
  });

  it("ignores a rounding surplus without losing the actual wages earned", () => {
    const rounded = pay("taxpayer", 30000);
    const run = evaluate("none", {
      [w2]: { ...document, box1: 30000.4, box2: 3000.4 },
      [secondW2]: { employerName: "Second", box1: 30000.4, box2: 3000.4 },
      [ownPay]: rounded,
      [extraPay]: rounded,
    });
    expect(run.line("1a")).toEqual(amount(90000));
    expect(run.line("25a")).toEqual(amount(9000));
    expect(communityWagesInLine1a(run.info)).toBe(29999);
  });

  it("allows the rounding of withholding alone, including the exact half-dollar boundary", () => {
    const adjusted = { ...document, box1: 30001, box2: 3000.5 };
    const answers = { [w2]: adjusted, [ownPay]: own, [extraPay]: own };
    const run = evaluate("none", {
      ...answers,
      [secondW2]: { ...adjusted, employerName: "Second" },
    });
    expect(run.line("25a")).toEqual(amount(9002));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    const short = evaluate("none", {
      ...answers,
      [secondW2]: { ...adjusted, employerName: "Second", box2: 3000.49 },
    });
    expect(short.line("1a")).toEqual(amount(90002));
    expect(short.line("25a")).toMatchObject({ ok: false });
    expect(short.pending.pendingFacts).toEqual(expect.arrayContaining([ownPay, extraPay]));
  });

  it("counts the rounding allowance for both own wage items, never the spouse's", () => {
    const adjusted = { ...document, box1: 30000.5, box2: 3001 };
    const answers = { [w2]: adjusted, [ownPay]: own, [extraPay]: own };
    const run = evaluate("none", {
      ...answers,
      [secondW2]: { ...adjusted, employerName: "Second" },
    });
    expect(run.line("1a")).toEqual(amount(90002));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    const short = evaluate("none", {
      ...answers,
      [secondW2]: { ...adjusted, employerName: "Second", box1: 30000.49 },
    });
    expectPayWaits(short);
    expect(short.pending.pendingFacts).toEqual(expect.arrayContaining([ownPay, extraPay]));
  });

  it.each([5, 10000, 60000])("still asks when the W-2 is short by %i dollars", (short) => {
    const run = evaluate("none", {
      [w2]:
        short === 60000 ? undefined : { employerName: "Clinic", box1: 60000 - short, box2: 6000 },
    });
    expect(run.pending.pendingFacts).toEqual([ownPay]);
    expectPayWaits(run);
  });

  it("keeps the part of a W-2 not assigned to an item on the return", () => {
    const run = evaluate("none", { [w2]: { employerName: "Clinic", box1: 65000, box2: 6500 } });
    expect(run.line("1a")).toEqual(amount(95000));
    expect(run.line("25a")).toEqual(amount(9500));
    expect(communityWagesInLine1a(run.info)).toBe(30000);
  });

  it("credits withholding in the spouse's separate row with zero pay", () => {
    const run = evaluate("none", {
      [w2]: undefined,
      [ownPay]: undefined,
      [spousePay]: { ...pay("spouse", 120000), federalWithholding: 0 },
      [extraPay]: { ...pay("spouse", 0), federalWithholding: 12000 },
    });
    expect(run.field("form-8958.1.line.11_taxes_withheld_row_1_col_b")).toEqual(amount(6000));
    expect(run.line("25a")).toEqual(amount(6000));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });

  it("credits half the tax on the filer's zero-pay W-2", () => {
    const run = evaluate("none", {
      [w2]: { employerName: "Clinic", box1: 60000, box2: 0 },
      [secondW2]: { employerName: "Second", box1: 0, box2: 5000 },
      [ownPay]: untaxedAtSource(60000),
      [spousePay]: pay("spouse", 0),
      [extraPay]: { ...pay("taxpayer", 0), federalWithholding: 5000 },
    });
    expect(run.field("form-8958.1.line.11_taxes_withheld_row_1_col_b")).toEqual(amount(2500));
    expect(run.line("25a")).toEqual(amount(2500));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });
});
