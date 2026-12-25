/* Expectations from 2025 Pub. 970 ch. 7 and FTB 3805P Part II. */
import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import {
  costKey,
  costs,
  credit,
  creditKey,
  eiraDecisions,
  eiraFacts,
  fact,
  family,
  form1099Q,
  qKey,
  withCredit,
} from "../../../scenarios/synthetic/eira/facts.js";

const paper = (changes: object = {}, key = qKey) =>
  fact("education", key, { ...form1099Q, ...changes });
const answers = (changes: object = {}) => fact("education", costKey, { ...costs, ...changes });
const noCollege = { tuitionAndFees: 0, roomAndBoard: 0 };
const federal = "schedule-1.0.line.8z";
const ca = "schedule-ca.1.line.b8z_additions";
const fedTax = "form-5329.0.line.8_additional_tax_education_able";
const caTax = "form-3805p.0.part2.line_8_education_able_tax_due";
const exempt = "form-5329.0.line.6_education_able_not_subject";

function read(facts = eiraFacts) {
  const result = evaluateScenario({
    filing: { id: "eira", taxYear: 2025 },
    facts,
    decisions: eiraDecisions,
  });
  const line = (id: string) =>
    result.forms.get(id.split(".")[0])?.fields.find((field) => field.fieldId === id)?.result;
  const value = (id: string) => {
    const field = line(id);
    return field?.ok ? field.value : undefined;
  };
  const files = (id: string) => {
    const mustFile = result.forms.get(id)?.mustFile;
    return mustFile?.ok && mustFile.value;
  };
  const pending = pendingInputs(result).pendingFacts.filter((key) => key.includes("qtp"));
  return { value, line, files, pending, info: result.filingInfo };
}

describe("one student's 529 and Form 8863 answers", () => {
  const terms = [
    { description: "Spring", tuitionAndFeesPaid: 4000, taxFreeAssistance: 3000 },
    { description: "Fall", tuitionAndFeesPaid: 6000, taxFreeAssistance: 5000 },
  ];
  const student = (changes: object = {}) => [
    ...withCredit.filter((row) => row.key !== creditKey),
    fact("education", creditKey, { ...credit, academicPeriods: terms, ...changes }),
  ];
  const matching = { taxFreeAssistance: 8000, scholarshipWithdrawal: 0 };

  it.each([
    ["tax-free aid", student(), {}, "$0", "$8,000"],
    ["tuition", withCredit, { tuitionAndFees: 0 }, "$0", "$10,000"],
    ["tax-free aid", student(), { ...matching, taxFreeAssistance: 7999.99 }, "$7,999.99", "$8,000"],
    [
      "tuition",
      student({ aocClaimedFourPriorYears: true }),
      { ...matching, tuitionAndFees: 9999.99 },
      "$9,999.99",
      "$10,000",
    ],
  ] as const)(
    "asks about %s below the credit total (case %#)",
    (kind, students, plan, stated, total) => {
      const { pending, value, info } = read([...students, paper(), answers(plan)]);
      expect(pending).toEqual([costKey]);
      for (const detail of [credit.studentName, kind, stated, total, "1099-Q", "8863", "?"])
        expect(info.qtp?.reason).toContain(detail);
      expect(value(federal)).toBeUndefined();
      expect(value(fedTax)).toBeUndefined();
      expect(value(caTax)).toBeUndefined();
    },
  );

  it("asks once for both shortfalls when the beneficiary matches by TIN alone", () => {
    const key = "education.qtp_student.eri-example";
    const { info, pending } = read([
      ...student(),
      paper({
        recipient: { firstName: "Eri", lastName: "Example", ssn: credit.studentSsn },
        box6: false,
      }),
      fact("education", key, {
        ...costs,
        tuitionAndFees: 7000,
        taxFreeAssistance: 5500,
        forms: [{ ...costs.forms[0], recipient: "other" }],
      }),
    ]);
    expect(pending).toEqual([key]);
    for (const detail of [credit.studentName, "$7,000", "$10,000", "$5,500", "$8,000"])
      expect(info.qtp?.reason).toContain(detail);
    expect(info.qtp?.otherRecipients).toEqual([]);
  });

  it.each([
    [10000, 8000],
    [11000, 9000],
  ])("allows plan tuition %i and aid %i", (tuitionAndFees, taxFreeAssistance) => {
    const { pending, value } = read([
      ...student(),
      paper(),
      answers({ tuitionAndFees, taxFreeAssistance, scholarshipWithdrawal: 0 }),
    ]);
    expect(pending).toEqual([]);
    // $6,000 left after aid and $2,000 used for the credit. Only $500 of earnings escape the extra tax.
    expect(value(federal)).toBe(3500);
    expect(value(fedTax)).toBe(300);
    expect(value("form-1040.line.24")).toBe(14278);
    expect(value("schedule-ca.1.line.b8z_federal")).toBe(3500);
    expect(value(caTax)).toBe(75);
  });

  it("compares net tuition without counting course materials or the school's box 1", () => {
    const periods = [
      {
        ...credit.academicPeriods[0],
        tuitionAndFeesPaid: 10500,
        refunds: 500,
        courseMaterialsPaid: 200,
      },
    ];
    const { pending, value } = read([...student({ academicPeriods: periods }), paper(), answers()]);
    expect(pending).toEqual([]);
    expect(value(federal)).toBe(2000);
  });

  it("includes aid for the term received before filing and keeps cents through the sum", () => {
    const periods = [
      { ...terms[0], taxFreeAssistance: 3000.1 },
      { ...terms[1], taxFreeAssistance: 4999.2, taxFreeAssistanceAfter2025: 1 },
    ];
    const inputs = [...student({ academicPeriods: periods }), paper()];
    const ask = read([...inputs, answers({ ...matching, taxFreeAssistance: 8000.29 })]);
    expect(ask.pending).toEqual([costKey]);
    expect(ask.info.qtp?.reason).toContain("$8,000.30");
    expect(read([...inputs, answers({ ...matching, taxFreeAssistance: 8000.3 })]).pending).toEqual(
      [],
    );
  });

  it.each(["taxFreeAssistance", "tuitionAndFeesPaid"])(
    "does not treat a missing term's %s as zero",
    (field) => {
      const periods = [{ ...terms[0], [field]: undefined }, terms[1]];
      const { pending } = read([
        ...student({ academicPeriods: periods }),
        paper(),
        answers(matching),
      ]);
      expect(pending).toEqual([costKey]);
    },
  );

  it("does not compare a different student's credit or a credit absent from this return", () => {
    const plan = fact("education", "education.qtp_student.sam", {
      ...costs,
      ...noCollege,
      noCreditHere: true,
    });
    expect(read([...student(), paper(), plan]).pending).toEqual([]);
    expect(read([...family, paper(), answers(noCollege)]).pending).toEqual([]);
  });
});

describe("529 distributions in a whole return", () => {
  it("uses the credit expenses once and taxes only the excess on both returns", () => {
    const { value, pending } = read();
    expect(value(federal)).toBe(2000);
    expect(value("form-1040.line.11a")).toBe(147500);
    expect(value(exempt)).toBe(1000);
    expect(value(fedTax)).toBe(100);
    expect(value("schedule-2.0.line.8_additional_tax_iras_tax_favored_accounts")).toBe(100);
    expect(value(caTax)).toBe(25);
    expect(value("form-540.line.63_other_taxes_credit_recapture")).toBe(25);
    expect(pending).toEqual([]);
  });
  it("keeps the student's income off the parents' return even with the parents' credit", () => {
    const { files, value, info } = read([
      ...withCredit,
      paper({
        recipient: { firstName: "Eri", lastName: "Example", ssn: credit.studentSsn },
        box6: false,
      }),
      answers({ forms: [{ ...costs.forms[0], recipient: "other" }] }),
    ]);
    expect(value(federal)).toBeUndefined();
    expect(files("form-5329")).toBe(false);
    expect(files("form-3805p")).toBe(false);
    expect(info).toMatchObject({ qtp: { otherRecipients: [{ student: "eri", income: 2000 }] } });
  });
  it("nothing taxable when expenses cover a $15,000 withdrawal", () => {
    const { files, pending } = read([
      ...family,
      paper({ box1: 15000, box3: 10000 }),
      answers({ tuitionAndFees: 20000 }),
    ]);
    expect(files("form-5329")).toBe(false);
    expect(files("form-3805p")).toBe(false);
    expect(files("schedule-1")).toBe(false);
    expect(pending).toEqual([]);
  });
  it("caps 2025 school tuition once and keeps California's $2,000 next to unrelated income", () => {
    const { value } = read([
      ...family,
      paper({ box1: 14000, box2: 2800, box3: 11200 }),
      answers({ ...noCollege, k12Tuition: 14000 }),
      fact("other", "other_income.other_items", [{ description: "Award", amount: 120 }]),
    ]);
    expect(value(federal)).toBe(920);
    expect(value(fedTax)).toBe(80);
    expect(value(ca)).toBe(2000);
    expect(value("schedule-ca.2.line.b9a_additions")).toBe(2000);
    expect(value("form-540.line.17_ca_agi")).toBe(148420);
    expect(value(caTax)).toBe(70);
  });
  it("files only the California additional tax when all tuition qualifies federally", () => {
    const { value, files } = read([
      ...family,
      paper({ box1: 10000, box2: 2000, box3: 8000 }),
      answers({ ...noCollege, k12Tuition: 10000 }),
    ]);
    expect(files("form-5329")).toBe(false);
    expect(value(ca)).toBe(2000);
    expect(value("form-540.line.17_ca_agi")).toBe(147500);
    expect(value(caTax)).toBe(50);
  });
  it.each([
    [7000, undefined, undefined, undefined],
    [9000, 400, 40, 10],
  ])("counts 3,000 of own loan payments with %i used earlier", (prior, income, tax, state) => {
    const { value, pending } = read([
      ...family,
      paper({ box1: 3000, box2: 600, box3: 2400 }),
      answers({ ...noCollege, loan: 3000, priorLoan: prior }),
    ]);
    expect(value(federal)).toBe(income);
    expect(value(fedTax)).toBe(tax);
    expect(value(caTax)).toBe(state);
    expect(pending).toEqual([]);
  });
  it("asks how much of the loan limit was used rather than assuming zero", () => {
    expect(read([...family, paper(), answers({ ...noCollege, loan: 3000 })]).pending).toContain(
      costKey,
    );
  });
  it("pools expenses by student once across two plans with different earnings ratios", () => {
    const second = "payer.second.1099q";
    const { value } = read([
      ...withCredit,
      paper({ box1: 8000, box2: 1000, box3: 7000 }),
      paper({ record: "plan-b", box1: 12000, box2: 4000, box3: 8000 }, second),
      answers({
        forms: [...costs.forms, { key: second, record: "plan-b", recipient: "taxpayer" }],
      }),
    ]);
    expect(value(federal)).toBe(2000);
    expect(value(fedTax)).toBe(100);
  });
  it("refigures an amended credit and a credit on another return", () => {
    const changed = withCredit.map((row) =>
      row.key !== creditKey
        ? row
        : fact("education", creditKey, {
            ...credit,
            academicPeriods: [
              { description: "Fall", tuitionAndFeesPaid: 2000, taxFreeAssistance: 0 },
            ],
          }),
    );
    expect(read([...changed, paper(), answers()]).value(federal)).toBe(1500);
    expect(read([...family, paper(), answers({ otherCreditExpenses: 4000 })]).value(federal)).toBe(
      2000,
    );
    expect(read([...family, paper(), answers()]).value(federal)).toBe(1000);
  });
  it("uses no credit costs if other income puts the joint return over $180,000", () => {
    const { value } = read([...eiraFacts, fact("other", "other_income.prizes_and_awards", 40000)]);
    expect(value(federal)).toBe(1000);
    expect(value(fedTax)).toBe(100);
  });
  it("names the credit phaseout edge when $33,000 more income makes the credit eliminate itself", () => {
    expect(
      read([...eiraFacts, fact("other", "other_income.prizes_and_awards", 33000)]).pending.length,
    ).toBeGreaterThan(0);
  });
  it("matches Pub. 970 examples 1 and 2, including the parents' tax credit", () => {
    const form = paper({ box1: 5300, box2: 950, box3: 4350 });
    const aid = {
      tuitionAndFees: 8300,
      roomAndBoard: 0,
      taxFreeAssistance: 3100,
      scholarshipWithdrawal: 0,
    };
    expect(read([...family, form, answers(aid)]).value(federal)).toBe(18);
    expect(
      read([...family, form, answers({ ...aid, otherCreditExpenses: 4000 })]).value(federal),
    ).toBe(735);
  });
  it("limits the exception to withdrawals made for tax-free aid plus the credit difference", () => {
    const { value } = read([
      ...withCredit,
      paper(),
      answers({ taxFreeAssistance: 2000, scholarshipWithdrawal: 2000 }),
    ]);
    expect(value(federal)).toBe(2500);
    expect(value(exempt)).toBe(1500);
    expect(value(fedTax)).toBe(100);
    expect(value(caTax)).toBe(25);
  });
  it("doesn't reuse answers after a correction or on an unlinked statement", () => {
    expect(
      read([...withCredit, paper({ record: "replacement" }), answers()]).pending.length,
    ).toBeGreaterThan(0);
    expect(read([...withCredit, paper()]).pending.length).toBeGreaterThan(0);
  });
  it("matches the actual student on Form 8863 by printed TIN even if the slugs differ", () => {
    const studentForm = paper({
      recipient: { firstName: "Eri", lastName: "Example", ssn: credit.studentSsn },
      box6: false,
    });
    const { info } = read([
      ...withCredit,
      studentForm,
      fact("education", "education.qtp_student.eri-example", {
        ...costs,
        forms: [{ ...costs.forms[0], recipient: "other" }],
      }),
    ]);
    expect(info).toMatchObject({ qtp: { otherRecipients: [{ income: 2000 }] } });
  });
  it("asks whose credit it is when a nonbeneficiary's form has no confirmed match", () => {
    const { pending } = read([
      ...withCredit,
      paper(),
      fact("education", "education.qtp_student.unknown", costs),
    ]);
    expect(
      read([
        ...withCredit,
        paper(),
        fact("education", "education.qtp_student.unknown", { ...costs, noCreditHere: true }),
      ]).value(federal),
    ).toBe(1000);
    expect(pending.length).toBeGreaterThan(0);
  });
  it("allocates the annual ratio to parent and student without assigning the student's income to the parent", () => {
    const second = "payer.second.1099q";
    const studentForm = paper(
      {
        record: "plan-b",
        box1: 12000,
        box2: 4000,
        box3: 8000,
        recipient: { firstName: "Eri", lastName: "Example", ssn: credit.studentSsn },
        box6: false,
      },
      second,
    );
    const { info, value } = read([
      ...withCredit,
      paper({ box1: 8000, box2: 1000, box3: 7000 }),
      studentForm,
      answers({ forms: [...costs.forms, { key: second, record: "plan-b", recipient: "other" }] }),
    ]);
    expect(value(federal)).toBe(400);
    expect(value(fedTax)).toBe(20);
    expect(info).toMatchObject({ qtp: { otherRecipients: [{ income: 1600 }] } });
  });
  it("never counts the same student's costs twice under two different slugs", () => {
    const otherKey = "payer.second.1099q";
    const student = {
      recipient: { firstName: "Eri", lastName: "Example", ssn: credit.studentSsn },
      box6: false,
    };
    const { pending } = read([
      ...withCredit,
      paper(student),
      paper({ ...student, record: "plan-b" }, otherKey),
      answers({ forms: [{ ...costs.forms[0], recipient: "other" }] }),
      fact("education", "education.qtp_student.eri-example", {
        ...costs,
        forms: [{ key: otherKey, record: "plan-b", recipient: "other" }],
      }),
    ]);
    expect(pending.length).toBeGreaterThan(0);
  });
  it("excludes scholarship withdrawals only after the family confirms the amount", () => {
    expect(
      read([...family, paper(), answers({ taxFreeAssistance: 100, scholarshipWithdrawal: 101 })])
        .pending.length,
    ).toBeGreaterThan(0);
    expect(
      read([...family, paper(), answers({ taxFreeAssistance: 0, scholarshipWithdrawal: 200 })])
        .pending.length,
    ).toBeGreaterThan(0);
  });
  it("checks any overlap with loan interest reported on Form 1098-E", () => {
    const loan = fact("education", "lender.example.student_loan_interest", {
      lenderName: "Example",
      box1: 500,
    });
    const { pending } = read([...family, paper(), answers({ loan: 3000, priorLoan: 0 }), loan]);
    expect(pending.length).toBeGreaterThan(0);
  });
  it("reconfirms a pooled answer after one of its forms leaves", () => {
    const stale = { key: "payer.removed.1099q", record: "old", recipient: "taxpayer" };
    expect(
      read([...withCredit, paper(), answers({ forms: [...costs.forms, stale] })]).pending.length,
    ).toBeGreaterThan(0);
    expect(read([...withCredit, paper(), answers()]).value(federal)).toBe(2000);
  });
  it("requires separate California forms when both spouses have taxable withdrawals", () => {
    const second = "payer.second.1099q";
    const spouse = paper(
      {
        record: "plan-b",
        recipient: { firstName: "Teo", lastName: "Example", ssn: "666-00-0531" },
      },
      second,
    );
    const { line, pending } = read([
      ...family,
      paper(),
      spouse,
      answers({ forms: [...costs.forms, { key: second, record: "plan-b", recipient: "spouse" }] }),
    ]);
    expect(line(caTax)).toMatchObject({ ok: false, reason: expect.stringMatching(/separate/i) });
    expect(pending.length).toBeGreaterThan(0);
  });
  it("keeps one spouse's earnings on that person's form", () => {
    const spouse = { firstName: "Teo", lastName: "Example", ssn: "666-00-0531" };
    const { info, value } = read([
      ...withCredit,
      paper({ recipient: spouse }),
      answers({ forms: [{ ...costs.forms[0], recipient: "spouse" }] }),
    ]);
    expect(value(federal)).toBe(2000);
    expect(info.form5329Filers?.map((filer) => filer.owner)).toEqual(["spouse"]);
    expect(info.educationAbleOwners).toEqual(["spouse"]);
    expect(value("form-3805p.0.header.first_name")).toBe("Teo");
  });
  it("uses the capped lifetime learning expenses", () => {
    const changed = withCredit.map((row) =>
      row.key !== creditKey
        ? row
        : fact("education", creditKey, {
            ...credit,
            aocClaimedFourPriorYears: true,
            academicPeriods: [
              { description: "Fall", tuitionAndFeesPaid: 14000, taxFreeAssistance: 0 },
            ],
          }),
    );
    const { value } = read([...changed, paper(), answers({ tuitionAndFees: 14000 })]);
    // 20,000 paid - 10,000 on line 11 leaves half the distribution qualified.
    expect(value(federal)).toBe(2500);
    expect(value(exempt)).toBe(2500);
    expect(value(fedTax)).toBe(0);
  });
  it("counts qualifying registered apprenticeship expenses in both states", () => {
    const { value, pending } = read([
      ...family,
      paper(),
      answers({ ...noCollege, apprenticeship: 16000 }),
    ]);
    expect(value(federal)).toBe(1000);
    expect(value(caTax)).toBe(25);
    expect(pending).toEqual([]);
  });
  it("keeps assistance and expense answers explicit", () => {
    expect(
      read([...family, paper(), answers({ roomAndBoard: undefined })]).pending.length,
    ).toBeGreaterThan(0);
    expect(
      read([...family, paper(), answers({ taxFreeAssistance: undefined })]).pending.length,
    ).toBeGreaterThan(0);
  });
  it("keeps special cases open without invented amounts and reads the optional disability code", () => {
    expect(
      read([
        ...family,
        paper(),
        fact("education", costKey, { forms: costs.forms, special: "refund_recontributed" }),
      ]).line(federal),
    ).toMatchObject({ ok: false, reason: expect.stringMatching(/refund/i) });
    expect(read([...family, paper({ box7: 4 }), answers()]).line(federal)).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/disability/i),
    });
  });
  it("does not let the tax-free loan deduction count the same interest twice", () => {
    const loan = fact("education", "lender.example.student_loan_interest", {
      lenderName: "Example",
      box1: 500,
    });
    expect(
      read([
        ...family,
        paper(),
        answers({ loan: 3000, priorLoan: 0, loanInterestOverlap: true }),
        loan,
      ]).pending.length,
    ).toBeGreaterThan(0);
    expect(
      read([
        ...family,
        paper(),
        answers({ loan: 3000, priorLoan: 0, loanInterestOverlap: false }),
        loan,
      ]).pending.length,
    ).toBe(0);
  });
  it("ignores orphaned answers and changes nothing when the form leaves", () => {
    const before = read(withCredit);
    const after = read([...withCredit, answers()]);
    expect(after.pending).toEqual([]);
    expect(after.value("form-1040.line.24")).toEqual(before.value("form-1040.line.24"));
    expect(after.files("form-5329")).toBe(false);
  });
  it.each([
    ["coverdell", { box5: "coverdell" }],
    ["able", { box5: "able" }],
    ["transfer", { box4a: true }],
    ["Roth", { box4b: true }],
  ] as const)("names the %s stop and keeps it pending", (name, changes) => {
    const { pending, line } = read([...family, paper(changes)]);
    expect(pending.length).toBeGreaterThan(0);
    expect(line(federal)).toMatchObject({
      ok: false,
      reason: expect.stringMatching(new RegExp(name, "i")),
    });
  });
  it.each([
    "beneficiary_change",
    "refund_recontributed",
    "death_or_disability",
    "new_2025_expenses",
  ])("names special case %s", (special) => {
    const { line, pending } = read([...family, paper(), answers({ special })]);
    expect(pending.length).toBeGreaterThan(0);
    expect(line(federal)).toMatchObject({ ok: false, unsupported: true });
  });
});
