import { describe, expect, it } from "vitest";
import {
  CA_FILING_STATUS_KEY,
  PRIOR_YEAR_KEYS,
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  STATE_REFUND_KEYS,
  makeGovernmentPaymentsFactKey,
  makeW2FactKey,
  type AIDecisionRow,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
  type PriorYearForm6251ReturnFactValue,
  type PriorYearScheduleAFactValue,
  type PriorYearScheduleDFactValue,
  type TaxFactRow,
} from "../../../../src/facts/index.js";
import {
  evaluateScenario,
  pendingInputs,
  priorYearWorkpaper,
  readyToFile,
} from "../../../../src/index.js";
import type { AnyFormField } from "../../../../src/types.js";

const USER_ID = "prior-year-test-user";
const FILING = { id: "filing-2025", taxYear: 2025 };
const CREATED_AT = "2026-12-11T00:00:00Z";

function makeFact(category: string, key: string, value: unknown, sourceNote = "test"): TaxFactRow {
  return {
    id: `f-${key}`,
    userId: USER_ID,
    taxYear: 2025,
    category,
    key,
    value,
    sourceNote,
    createdAt: CREATED_AT,
  };
}

function makeDecision(decisionKey: string, decision: unknown): AIDecisionRow {
  return {
    id: `d-${decisionKey}`,
    userId: USER_ID,
    taxYear: 2025,
    decisionKey,
    decision,
    rationale: "test",
    supportingFactKeys: [],
    confidence: "high",
    dissentingConsiderations: null,
    authorityCitations: null,
    sourceNote: "test",
    createdAt: CREATED_AT,
    verdict: null,
    verdictReason: null,
    verdictAt: null,
  };
}

function base2025Facts(): TaxFactRow[] {
  return [
    makeFact("identity", "identity.name.first", "Xavier"),
    makeFact("identity", "identity.name.last", "Becerra"),
    makeFact("identity", "identity.ssn", "400-00-0301"),
    makeFact("identity", "identity.dob", "01/26/1958"),
    makeFact("identity", "identity.occupation", "Attorney"),
    makeFact("identity", "identity.phone", "9165550100"),
    makeFact("identity", "identity.address.street", "300 Capitol Mall"),
    makeFact("identity", "identity.address.city", "Sacramento"),
    makeFact("identity", "identity.address.state", "CA"),
    makeFact("identity", "identity.address.zip", "95814"),
    makeFact("identity", "identity.address.county", "Sacramento"),
    makeFact("identity", "identity.spouse.name.first", "Carolyn"),
    makeFact("identity", "identity.spouse.name.last", "Reyes"),
    makeFact("identity", "identity.spouse.ssn", "400-00-0302"),
    makeFact("identity", "identity.spouse.dob", "01/01/1959"),
    makeFact("identity", "identity.spouse.occupation", "Physician"),
    makeFact("health_coverage", "health_coverage.full_year_mec", true),
    makeFact("use_tax", "use_tax.owed_amount", 0),
    makeFact("wages", makeW2FactKey("employer"), {
      owner: "taxpayer",
      employerName: "Employer",
      employerEin: "99-0000301",
      box1: 200_000,
      box2: 35_000,
      box3: 176_100,
      box4: 10_918,
      box5: 200_000,
      box6: 2_900,
      box17: 15_000,
    }),
  ];
}

function base2025Decisions(): AIDecisionRow[] {
  return [
    makeDecision("decisions.scope.filing_status", "married_filing_jointly"),
    makeDecision("decisions.scope.must_file_federal", true),
    makeDecision("decisions.scope.must_file_ca_540", true),
    makeDecision("decisions.scope.ca_residency", "full_year"),
    makeDecision("decisions.scope.mailing_same_as_principal_residence", true),
    makeDecision("decisions.scope.use_tax_zero_reason", "no_use_tax_owed"),
    makeDecision("decisions.itemize_vs_standard", "standard"),
    makeDecision("decisions.refund.refund_full_overpayment_federal", true),
    makeDecision("decisions.refund.refund_full_overpayment_ca", true),
  ];
}

function fieldValue(fields: readonly AnyFormField[], fieldId: string): unknown {
  const field = fields.find((candidate) => candidate.fieldId === fieldId);
  return field?.result.ok ? field.result.value : undefined;
}

describe("resolvePriorYearFacts integration with evaluateScenario", () => {
  it("flows 2024 Form 1040 line 36 overpayment applied into 2025 Form 1040 line 26 and preserves changed 2025 facts", () => {
    const prior1040: PriorYearForm1040FactValue = {
      returnYear: 2024,
      filingStatus: "married_filing_jointly",
      taxpayer: {
        firstName: "Xavier",
        lastName: "Becerra",
        occupation: "US HHS Secretary",
        bornBeforeThreshold: true,
      },
      spouse: {
        firstName: "Carolyn",
        lastName: "Reyes",
        occupation: "Physician",
        bornBeforeThreshold: true,
      },
      address: { street: "100 Old St", city: "Oakland", state: "CA", zip: "94607" },
      itemized: false,
      digitalAssets: true,
      lines: {
        line1z: 400_000,
        line7: 15_000,
        line11: 481_105,
        line12: 32_300,
        line15: 432_413,
        line22: 91_836,
        line24: 116_022,
        line36: 13_661,
      },
    };

    const scenario = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact(
          PRIOR_YEAR_RETURN_CATEGORY,
          PRIOR_YEAR_RETURN_KEYS.form1040,
          prior1040,
          "2024 Form 1040 (pp. 1–2)",
        ),
        makeFact(
          PRIOR_YEAR_RETURN_CATEGORY,
          PRIOR_YEAR_RETURN_KEYS.recurringSources,
          { returnYear: 2024, formsPresent: ["form_1040", "schedule_d", "form_8949", "form_540"] },
          "2024 return packet",
        ),
      ],
      decisions: base2025Decisions(),
    });

    const form1040 = scenario.forms.get("form-1040")!;
    expect(fieldValue(form1040.fields, "form-1040.line.26")).toBe(13_661);
    /* 2025 mutable facts must NEVER be clobbered by 2024 facts. */
    expect(scenario.filingInfo.homeAddressCity).toBe("Sacramento");
    expect(scenario.filingInfo.taxpayerOccupation).toBe("Attorney");

    /* Consolidated workpaper detects both matches and 2024->2025 changes. */
    const workpaper = priorYearWorkpaper(scenario);
    expect(workpaper.hasPriorYearReturn).toBe(true);
    expect(workpaper.headline.federalAgi).toBe(481_105);
    expect(workpaper.headline.federalOverpaymentApplied).toBe(13_661);
    expect(workpaper.incomeBreakdown).toEqual([
      { line: "1z", label: "Wages, salaries, tips", amount: 400_000 },
      { line: "7", label: "Capital gain or (loss)", amount: 15_000 },
      { line: "11", label: "Adjusted gross income (AGI)", amount: 481_105 },
    ]);
    expect(workpaper.activitySignals.digitalAssets).toBe(true);
    expect(workpaper.activitySignals.formsPresent).toEqual([
      "form_1040",
      "schedule_d",
      "form_8949",
      "form_540",
    ]);
    expect(workpaper.activitySignals.suggestedTopics).toContain(
      "Digital assets / crypto activity (2024 Form 1040 checked Yes)",
    );
    expect(workpaper.activitySignals.suggestedTopics).toContain(
      "Stock / investment sales (Schedule D / Form 8949)",
    );
    const byField = new Map(workpaper.carryforwardCandidates.map((item) => [item.field, item]));
    expect(byField.get("filing_status")?.status).toBe("matches_current");
    expect(byField.get("spouse_occupation")?.status).toBe("matches_current");
    expect(byField.get("address")?.status).toBe("changed_in_current");
    expect(byField.get("taxpayer_occupation")?.status).toBe("changed_in_current");
  });

  it("flows 2024 Schedule A into 2025 Schedule 1 line 1 when a 2025 Form 1099-G state tax refund exists", () => {
    const prior1040: PriorYearForm1040FactValue = {
      returnYear: 2024,
      filingStatus: "married_filing_jointly",
      taxpayer: { bornBeforeThreshold: false, blind: false },
      spouse: { bornBeforeThreshold: false, blind: false },
      itemized: true,
      lines: { line11: 300_000, line12: 36_000, line15: 264_000, line22: 48_000 },
    };
    const priorSchedA: PriorYearScheduleAFactValue = {
      returnYear: 2024,
      electedGeneralSalesTax: false,
      line5a: 9_000,
      line5d: 10_000,
      line5e: 10_000,
      line17: 36_000,
    };

    const scenario = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact("other", makeGovernmentPaymentsFactKey("ca-ftb", "1"), {
          payerName: "California FTB",
          box2: 1_200,
          box3: "2024",
        }),
        makeFact("other", STATE_REFUND_KEYS.pub525Case, false),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, prior1040),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.scheduleA, priorSchedA),
      ],
      decisions: base2025Decisions(),
    });

    const sched1 = scenario.forms.get("schedule-1")!;
    expect(sched1.mustFile).toMatchObject({ ok: true, value: true });
    expect(fieldValue(sched1.fields, "schedule-1.0.line.1")).toBe(1_200);
  });

  it("flows computed 2024 Schedule D capital loss carryover into 2025 Schedule D lines 6 and 14", () => {
    const prior1040: PriorYearForm1040FactValue = {
      returnYear: 2024,
      filingStatus: "married_filing_jointly",
      lines: { line11: 250_000, line15: 220_000, line22: 38_000 },
    };
    const priorSchedD: PriorYearScheduleDFactValue = {
      returnYear: 2024,
      line7: -5_000,
      line15: -10_000,
      line16: -15_000,
      line21: -3_000,
    };

    const scenario = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, prior1040),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.scheduleD, priorSchedD),
      ],
      decisions: base2025Decisions(),
    });

    const schedD = scenario.forms.get("schedule-d")!;
    expect(schedD.mustFile).toMatchObject({ ok: true, value: true });
    expect(fieldValue(schedD.fields, "schedule-d.0.line.6_short_term_loss_carryover")).toBe(2_000);
    expect(fieldValue(schedD.fields, "schedule-d.0.line.14_long_term_loss_carryover")).toBe(10_000);
  });

  it("guards Form 8801: 2024 Form 6251 with $0 AMT does not trigger Form 8801, while >$0 AMT does", () => {
    const prior1040: PriorYearForm1040FactValue = {
      returnYear: 2024,
      filingStatus: "married_filing_jointly",
      lines: { line11: 300_000, line15: 270_000, line22: 50_000 },
    };
    const zeroAmt6251: PriorYearForm6251ReturnFactValue = {
      returnYear: 2024,
      line1: 270_000,
      line10: 50_000,
      line11: 0,
    };
    const withoutAmt = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, prior1040),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form6251, zeroAmt6251),
      ],
      decisions: base2025Decisions(),
    });
    expect(withoutAmt.forms.get("form-8801")?.mustFile).toMatchObject({ ok: true, value: false });

    const withAmt = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, prior1040),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form6251, {
          ...zeroAmt6251,
          line11: 18_500,
        }),
      ],
      decisions: base2025Decisions(),
    });
    expect(withAmt.forms.get("form-8801")?.mustFile).toMatchObject({ ok: true, value: true });
  });

  it("flows 2024 California Form 540 overpayment applied into 2025 Form 540 line 72 and respects explicit 2025 overrides", () => {
    const prior1040: PriorYearForm1040FactValue = {
      returnYear: 2024,
      filingStatus: "married_filing_jointly",
      lines: { line11: 481_105, line22: 91_836 },
    };
    const prior540: PriorYearForm540FactValue = {
      returnYear: 2024,
      returnForm: "540",
      lines: { line17: 450_000, line48: 38_000, line64: 38_000, line98: 4_200 },
    };

    const scenario = evaluateScenario({
      filing: FILING,
      facts: [
        ...base2025Facts(),
        makeFact("other", PRIOR_YEAR_KEYS.federalAgi, 500_000, "amended 2024 1040-X"),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form1040, prior1040),
        makeFact(PRIOR_YEAR_RETURN_CATEGORY, PRIOR_YEAR_RETURN_KEYS.form540, prior540),
      ],
      decisions: base2025Decisions(),
    });

    const form540 = scenario.forms.get("form-540")!;
    expect(fieldValue(form540.fields, "form-540.line.72_ca_estimated_tax_payments")).toBe(4_200);
    /* Explicit prior_year.federal_agi ($500k) wins over 2024 Form 1040 line 11 ($481,105). */
    const workpaper = priorYearWorkpaper(scenario);
    expect(workpaper.derivedFacts.some((fact) => fact.key === PRIOR_YEAR_KEYS.federalAgi)).toBe(
      false,
    );
  });
});

describe("a joint return last year, not a joint one this year (priorYear-1)", () => {
  const last = (key: string, value: object) =>
    makeFact(PRIOR_YEAR_RETURN_CATEGORY, key, { returnYear: 2024, ...value });
  const lastYear = [
    last(PRIOR_YEAR_RETURN_KEYS.form1040, {
      filingStatus: "married_filing_jointly",
      lines: { line11: 397_000, line15: 367_800, line22: 75_000, line24: 75_000, line36: 9_000 },
    }),
    last(PRIOR_YEAR_RETURN_KEYS.scheduleD, {
      line7: -5_000,
      line15: -40_000,
      line16: -45_000,
      line21: -3_000,
    }),
    last(PRIOR_YEAR_RETURN_KEYS.charitableCarryover, { totalCarryover: 12_000 }),
    last(PRIOR_YEAR_RETURN_KEYS.form540, {
      returnForm: "540",
      lines: { line48: 24_000, line71: 23_900, line98: 4_200 },
    }),
  ];
  const evaluate = (status: string | undefined, facts: TaxFactRow[] = [], stored = lastYear) =>
    evaluateScenario({
      filing: FILING,
      facts: [...facts, ...base2025Facts(), ...stored],
      decisions: [
        ...(status ? [makeDecision("decisions.scope.filing_status", status)] : []),
        ...base2025Decisions().filter((row) => row.decisionKey !== "decisions.scope.filing_status"),
      ],
    });
  const waiting = [
    "ca_payments.prior_year_overpayment_applied",
    "capital_gains.long_term_loss_carryover",
    "capital_gains.short_term_loss_carryover",
    "charitable.carryover",
    "estimated_tax.prior_year_overpayment_applied",
    "prior_year.federal_tax",
  ];
  const line26 = (scenario: ReturnType<typeof evaluate>) =>
    fieldValue(scenario.forms.get("form-1040")!.fields, "form-1040.line.26");

  it("puts no joint amount on the return and waits for this filer's share of each", () => {
    const scenario = evaluate("single");
    expect(line26(scenario)).toBeUndefined();
    expect(scenario.forms.get("schedule-d")!.mustFile).toMatchObject({ ok: true, value: false });
    expect(pendingInputs(scenario).pendingFacts).toEqual(expect.arrayContaining(waiting));
    expect(readyToFile(pendingInputs(scenario))).toBe(false);
    const { warnings, derivedFacts } = priorYearWorkpaper(scenario);
    expect(warnings.join()).toContain("the federal refund put toward 2025 tax ($9,000)");
    /* What describes last year's return stays: its AGI, not a share of it. */
    expect(derivedFacts.map((fact) => fact.key)).toContain(PRIOR_YEAR_KEYS.federalAgi);
  });

  it("takes each stated share, 0 included, and stops asking", () => {
    const shares = waiting.map((key, index) => makeFact("other", key, index * 1_000));
    const scenario = evaluate("single", shares);
    expect(line26(scenario)).toBe(4_000);
    expect(scenario.jointAmountsToDivide).toEqual([]);
    expect(pendingInputs(scenario).pendingFacts).not.toEqual(expect.arrayContaining([waiting[0]]));
    expect(priorYearWorkpaper(scenario).warnings).toEqual([]);
  });

  it("asks for nothing more when no part of any amount is this filer's", () => {
    const stored = [
      ...lastYear,
      last(PRIOR_YEAR_RETURN_KEYS.form6251, { line1: 367_800, line10: 75_000, line11: 6_000 }),
      last(PRIOR_YEAR_RETURN_KEYS.form8801, { line26: 1_500 }),
      last(PRIOR_YEAR_RETURN_KEYS.nol, {
        carryovers: [{ yearOfLoss: 2022, carryoverTo2025: 10_000 }],
      }),
      last(PRIOR_YEAR_RETURN_KEYS.form1116, { passiveCarryover: 700 }),
    ];
    const none = evaluate("single", [], stored).jointAmountsToDivide.map(({ key }) =>
      makeFact("other", key, 0),
    );
    expect(none).toHaveLength(waiting.length + 4);
    expect(pendingInputs(evaluate("single", none, stored)).pendingFacts).toEqual(
      pendingInputs(evaluate("single", [], [])).pendingFacts,
    );
  });

  it("leaves a surviving spouse the payments and the 2024 tax whole, and divides the carryovers", () => {
    const scenario = evaluate("qualifying_surviving_spouse");
    expect(line26(scenario)).toBe(9_000);
    expect(scenario.jointAmountsToDivide.map(({ key }) => key)).toEqual([
      "capital_gains.short_term_loss_carryover",
      "capital_gains.long_term_loss_carryover",
      "charitable.carryover",
    ]);
    expect(priorYearWorkpaper(scenario).derivedFacts.map(({ key }) => key)).toEqual(
      expect.arrayContaining(["prior_year.federal_tax", "prior_year.ca_tax", waiting[0]]),
    );
  });

  it("asks for both spouses' 2024 tax after a marriage, and keeps the rest of the one return", () => {
    const [form1040, ...rest] = lastYear;
    const single = { ...(form1040!.value as object), filingStatus: "single" };
    const scenario = evaluate(
      "married_filing_jointly",
      [],
      [{ ...form1040!, value: single }, ...rest],
    );
    expect(line26(scenario)).toBe(9_000);
    expect(scenario.jointAmountsToDivide).toEqual([]);
    expect(pendingInputs(scenario).pendingFacts).toContain("prior_year.federal_tax");
    const { warnings, derivedFacts } = priorYearWorkpaper(scenario);
    expect(warnings).toHaveLength(2);
    expect(warnings.join()).toContain("FTB 5805 needs both spouses' 2024 California tax");
    expect(derivedFacts.map(({ key }) => key)).not.toContain("prior_year.ca_tax");
  });

  it("uses the amounts whole on a joint return, and while the status is undecided", () => {
    for (const status of ["married_filing_jointly", undefined]) {
      const scenario = evaluate(status);
      expect(scenario.jointAmountsToDivide).toEqual([]);
      expect(line26(scenario)).toBe(9_000);
    }
  });

  it("follows the California status for California amounts", () => {
    const stillJoint = makeFact("filing_status", CA_FILING_STATUS_KEY, "married_filing_jointly");
    const keys = evaluate("single", [stillJoint]).jointAmountsToDivide.map((row) => row.key);
    expect(keys).toContain("estimated_tax.prior_year_overpayment_applied");
    expect(keys).not.toContain("ca_payments.prior_year_overpayment_applied");
  });
});
