/*
 * Whose education credit it is: "you, your spouse, or a dependent you claim on
 * your tax return" (irs-8863-inst-2025::sec::who-can-claim-an-education-credit::b01).
 * The bases are lini, a head of household who claims Dara, a student, and
 * perrin, a couple who both study. Soren is Lini's grown son: 24, moved out,
 * claimed by no one here.
 */

import { describe, expect, it } from "vitest";
import {
  EIC_KEYS,
  FEDERAL_RETURN_KEYS,
  FORM_8862_KEYS,
  makeDependentFactKey,
  makeEducationCreditStudentFactKey,
  makeForm1098TFactKey,
  STUDENT_LOAN_KEYS,
  type DependentFactValue,
  type EducationCreditStudentFactValue,
  type Form1098TFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs, readyToFile } from "../../../../src/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { COLLEGE_1098T_KEY } from "../../../scenarios/synthetic/lini/facts.js";
import { liniScenario as lini } from "../../../scenarios/synthetic/lini/index.js";
import { perrinScenario as perrin } from "../../../scenarios/synthetic/perrin/index.js";
import type { Scenario } from "../../../types.js";

const DARA = makeDependentFactKey("dara");
const DARA_STUDENT = makeEducationCreditStudentFactKey("dara");
const SOREN_STUDENT = makeEducationCreditStudentFactKey("soren");
const SOREN_1098T = makeForm1098TFactKey("marion-state-college", "soren");
const MARISOL_STUDENT = makeEducationCreditStudentFactKey("marisol");

const valueIn = <T>(base: Scenario, key: string) =>
  base.facts.find((fact) => fact.key === key)!.value as T;
const dara = valueIn<DependentFactValue>(lini, DARA);
const daraStudent = valueIn<EducationCreditStudentFactValue>(lini, DARA_STUDENT);
const dara1098T = valueIn<Form1098TFactValue>(lini, COLLEGE_1098T_KEY);

const soren1098T: Form1098TFactValue = {
  ...dara1098T,
  studentName: "Soren Thornbury",
  studentTin: "XXX-XX-9502",
};
const sorenStudent: EducationCreditStudentFactValue = {
  ...daraStudent,
  studentName: "Soren Thornbury",
  studentSsn: "400-00-9502",
  institutions: [{ form1098TKey: SOREN_1098T, received2024Form1098TBox7: false }],
};

/* The base return with facts added, replaced, or taken out (undefined). */
function evaluate(
  changes: Record<string, unknown> = {},
  { base = lini, status }: { base?: Scenario; status?: string } = {},
) {
  const row = (key: string, value: unknown): TaxFactRow => ({
    ...base.facts[0]!,
    id: `f-${key}`,
    category: key.startsWith("dependent.") ? "dependents" : "education",
    key,
    value,
  });
  const decisions =
    status === undefined
      ? base.decisions
      : [
          ...base.decisions.filter((each) => each.decisionKey !== "decisions.scope.filing_status"),
          decisionRow({
            userId: base.userId,
            taxYear: base.taxYear,
            key: "decisions.scope.filing_status",
            decision: status,
            rationale: "test",
          }),
        ];
  const result = evaluateScenario({
    filing: { id: "form-8863-students-on-return", taxYear: base.taxYear },
    facts: [
      ...base.facts
        .filter((fact) => !(fact.key in changes) || changes[fact.key] !== undefined)
        .map((fact) => (fact.key in changes ? { ...fact, value: changes[fact.key] } : fact)),
      ...Object.keys(changes)
        .filter((key) => changes[key] !== undefined)
        .filter((key) => base.facts.every((fact) => fact.key !== key))
        .map((key) => row(key, changes[key])),
    ],
    decisions,
    authEmail: null,
  });
  const value = (fieldId: string) => {
    for (const form of result.forms.values()) {
      const found = form.fields.find((each) => each.fieldId === fieldId)?.result;
      if (found?.ok) return found.value;
    }
    return undefined;
  };
  const form = result.forms.get("form-8863");
  const pending = pendingInputs(result);
  const recertify = result.forms.get("form-8862")?.mustFile;
  return {
    files: form?.mustFile.ok && form.mustFile.value,
    students: result.filingInfo.form8863?.students.map((each) => each.factKey) ?? [],
    line20: value("form-8863.1.line.20_student_name"),
    recertification: {
      files: recertify?.ok && recertify.value,
      box: value("form-8862.0.line.2_claiming_aotc"),
      firstStudent: value("form-8862.2.line.18a_student_1_name"),
    },
    credits: [value("form-1040.line.29"), value("schedule-3.0.line.3")],
    ssn: [1, 2, 3]
      .map((part) => value(`form-8863.1.line.21_student_ssn_part${part}`))
      .filter((part) => part !== undefined)
      .join("-"),
    pending: pending.pendingFacts,
    ready: readyToFile(pending),
  };
}

/* Dara alone: 2,500, of which 1,000 is refundable. */
const DARA_ALONE = [1000, 1500];
const WAITS = [undefined, undefined];

describe("a student who is not on the return", () => {
  it("gives no credit with every answer in: the return asks whose student it is", () => {
    const run = evaluate({ [SOREN_1098T]: soren1098T, [SOREN_STUDENT]: sorenStudent });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toEqual([SOREN_STUDENT]);
  });

  it("false settles it: Dara's credit is the same as without him, and nothing waits", () => {
    const run = evaluate({ [SOREN_1098T]: soren1098T, [SOREN_STUDENT]: false });
    expect(run.credits).toEqual(DARA_ALONE);
    expect([run.files, run.ready]).toEqual([true, true]);
  });

  it("false for the only student: the form does not file, and nothing waits", () => {
    const run = evaluate({
      [COLLEGE_1098T_KEY]: undefined,
      [DARA_STUDENT]: undefined,
      [SOREN_1098T]: soren1098T,
      [SOREN_STUDENT]: false,
    });
    expect([run.files, run.ready]).toEqual([false, true]);
    expect(run.credits).toEqual(WAITS);
  });

  it("false leaves the recapture question: the refund may be of tuition claimed in an earlier year", () => {
    const run = evaluate({
      [SOREN_1098T]: { ...soren1098T, box4: 900 },
      [SOREN_STUDENT]: false,
    });
    expect(run.pending).toEqual([FEDERAL_RETURN_KEYS.educationCreditRecapture]);
  });
});

describe("a dependent student counts while the return claims the dependent", () => {
  it("recorded after the student: the credit waits, then comes in", () => {
    const run = evaluate({ [DARA]: undefined });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(DARA_STUDENT);
    expect(evaluate().credits).toEqual(DARA_ALONE);
  });

  it("claimed after a false: the answer is out of date, and the student is asked again", () => {
    const run = evaluate({ [DARA_STUDENT]: false });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toEqual([DARA_STUDENT]);
  });

  it.each([
    ["released to the other parent on Form 8332", { releasedToNoncustodialParent: true }],
    [
      "24 with an income over the limit, so no dependent",
      { dob: "09/30/2001", fullTimeStudent: false, grossIncome: 31000 },
    ],
  ])("%s: no credit in silence, and none lost in silence", (_, change) => {
    const run = evaluate({ [DARA]: { ...dara, ...change } });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(DARA_STUDENT);
    const settled = evaluate({ [DARA]: { ...dara, ...change }, [DARA_STUDENT]: false });
    expect(settled.files).toBe(false);
    expect(settled.pending).not.toContain(DARA_STUDENT);
  });
});

describe("the student's number, as shown on page 1 of the return (line 21)", () => {
  const withNumber = (studentSsn: string | undefined, dependent = dara) =>
    evaluate({ [DARA]: dependent, [DARA_STUDENT]: { ...daraStudent, studentSsn } });

  const masked = { ...daraStudent, studentSsn: "XXX-XX-8873" };
  const full = { ...daraStudent, studentSsn: "666-01-8873" };
  const dependent = { ...dara, ssn: full.studentSsn };
  const waitsForDara = {
    pending: [DARA_STUDENT],
    ready: false,
    credits: WAITS,
    students: [],
    line20: undefined,
    ssn: "",
  };

  it("asks for the full number even when the last four identify just one person", () => {
    expect(withNumber(masked.studentSsn, dependent)).toMatchObject(waitsForDara);
  });

  it("does not identify a student by matching all-zero placeholders", () => {
    const zeros = "0".repeat(9);
    const run = evaluate({
      [DARA]: { ...dara, ssn: zeros },
      [DARA_STUDENT]: { ...daraStudent, studentSsn: zeros },
      [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin: undefined },
    });
    expect(run.pending).toContain(DARA_STUDENT);
    expect(run.credits).toEqual(WAITS);
  });

  it("never moves Dara's credit to Mira when they share the last four and Dara leaves", () => {
    const mira = makeDependentFactKey("mira");
    const facts = {
      [mira]: { ...valueIn<DependentFactValue>(lini, mira), ssn: "666-02-8873" },
      [DARA]: dependent,
      [DARA_STUDENT]: masked,
    };
    expect(evaluate(facts)).toMatchObject(waitsForDara);
    expect(evaluate({ ...facts, [DARA]: undefined })).toMatchObject(waitsForDara);
    expect(evaluate({ ...facts, [DARA]: undefined, [DARA_STUDENT]: full })).toMatchObject(
      waitsForDara,
    );

    const run = evaluate({ ...facts, [DARA_STUDENT]: full });
    expect(run).toMatchObject({
      pending: [],
      ready: true,
      credits: DARA_ALONE,
      line20: full.studentName,
      ssn: full.studentSsn,
    });
    expect(dara1098T.studentTin).toBe(masked.studentSsn);
  });

  it("an ITIN counts as well as an SSN", () => {
    const itin = "900-70-8873";
    expect(withNumber(itin, { ...dara, ssn: undefined, tin: itin }).ssn).toBe(itin);
  });

  it.each([
    ["one digit off", "400-00-8878", dara],
    ["missing", undefined, dara],
    ["too short to tell", "73", dara],
    ["not on the dependent's record", daraStudent.studentSsn, { ...dara, ssn: undefined }],
  ])("%s: the student is asked again", (_, studentSsn, dependent) => {
    const run = withNumber(studentSsn, dependent);
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(DARA_STUDENT);
  });
});

describe("the student and the linked tuition statements", () => {
  it("asks when the statement names a different taxpayer, even with matching last four", () => {
    const run = evaluate({
      [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin: "666-01-8873" },
    });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(DARA_STUDENT);

    expect(evaluate().credits).toEqual(DARA_ALONE);
  });

  it("asks for one set of answers when two records name the same person", () => {
    const second = makeEducationCreditStudentFactKey("dara-second");
    const run = evaluate({ [second]: daraStudent });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toEqual(expect.arrayContaining([DARA_STUDENT, second]));

    expect(evaluate({ [second]: false }).credits).toEqual(DARA_ALONE);
  });

  it("does not attach a masked number to either of two possible students", () => {
    const run = evaluate({
      "identity.ssn": "666-02-8873",
      [DARA_STUDENT]: { ...daraStudent, studentSsn: "XXX-XX-8873" },
    });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(DARA_STUDENT);
  });
});

describe("the school printed a different number for Dara", () => {
  const studentSsn = "666-01-8873";
  const studentTin = "666-01-8874";
  const answers = { ...daraStudent, studentSsn };
  const changes = {
    [DARA]: { ...dara, ssn: studentSsn },
    [DARA_STUDENT]: answers,
    [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin },
  };
  const confirmed = {
    ...answers,
    confirmedTinMismatches: { [COLLEGE_1098T_KEY]: { studentTin, studentSsn } },
  };

  it("waits for one answer, then uses page 1 for line 21 once the filer confirms", () => {
    expect(evaluate(changes)).toMatchObject({
      pending: [DARA_STUDENT],
      credits: WAITS,
      ready: false,
    });
    const run = evaluate({ ...changes, [DARA_STUDENT]: confirmed });
    expect(run).toMatchObject({ pending: [], credits: DARA_ALONE, ready: true, ssn: studentSsn });
  });

  it("can confirm a mismatch in just the four digits the school printed", () => {
    const printed = "XXX-XX-8874";
    const facts = { ...changes, [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin: printed } };
    expect(evaluate(facts).pending).toEqual([DARA_STUDENT]);
    const answer = {
      ...answers,
      confirmedTinMismatches: { [COLLEGE_1098T_KEY]: { studentTin: printed, studentSsn } },
    };
    expect(evaluate({ ...facts, [DARA_STUDENT]: answer }).credits).toEqual(DARA_ALONE);
  });

  it("treats all zeros as no printed number, without asking for confirmation", () => {
    const run = evaluate({
      ...changes,
      [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin: "000-00-0000" },
    });
    expect(run).toMatchObject({ pending: [], credits: DARA_ALONE, ready: true, ssn: studentSsn });
  });

  it("false still leaves out a statement for a student the filer does not claim", () => {
    const run = evaluate({ ...changes, [DARA_STUDENT]: false });
    expect(run).toMatchObject({ files: false, pending: [], credits: WAITS, ready: true });
  });

  it("asks again if either number changes or the student leaves the return", () => {
    const facts = { ...changes, [DARA_STUDENT]: confirmed };
    const corrected = "666-01-8875";
    for (const change of [
      { [COLLEGE_1098T_KEY]: { ...dara1098T, studentTin: corrected } },
      {
        [DARA]: { ...dara, ssn: corrected },
        [DARA_STUDENT]: { ...confirmed, studentSsn: corrected },
      },
      { [DARA]: undefined },
    ]) {
      const run = evaluate({ ...facts, ...change });
      expect(run.credits).toEqual(WAITS);
      expect(run.pending).toContain(DARA_STUDENT);
    }
  });

  it("never credits the same statement twice if the school printed the parent's number", () => {
    const duplicate = makeEducationCreditStudentFactKey("dara-copy");
    const facts = {
      ...changes,
      "identity.ssn": studentTin,
      [STUDENT_LOAN_KEYS.claimedAsDependent]: false,
      [DARA_STUDENT]: confirmed,
    };
    const run = evaluate({ ...facts, [duplicate]: { ...answers, studentSsn: studentTin } });
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toEqual(expect.arrayContaining([DARA_STUDENT, duplicate]));
    expect(evaluate({ ...facts, [duplicate]: false }).credits).toEqual(DARA_ALONE);
  });

  it("one school's confirmation cannot clear another's mismatch", () => {
    const second = makeForm1098TFactKey("second-college", "dara");
    const run = evaluate({
      ...changes,
      [second]: { ...dara1098T, filerName: "Second College", studentTin },
      [DARA_STUDENT]: {
        ...confirmed,
        institutions: [
          ...confirmed.institutions,
          { form1098TKey: second, received2024Form1098TBox7: false },
        ],
      },
    });
    expect(run).toMatchObject({ credits: WAITS, pending: [DARA_STUDENT] });
  });
});

describe("the spouse", () => {
  it("counts on a joint return", () => {
    expect(evaluate({}, { base: perrin }).ready).toBe(true);
  });

  it("does not count on the return of one spouse alone", () => {
    const run = evaluate(
      { "employer.tularosa-basin": undefined },
      { base: perrin, status: "head_of_household" },
    );
    expect(run.credits).toEqual(WAITS);
    expect(run.pending).toContain(MARISOL_STUDENT);
  });

  it("nobody is asked on a married filing separately return, which takes no credit", () => {
    const run = evaluate({}, { base: perrin, status: "married_filing_separately" });
    expect(run.files).toBe(false);
    expect(run.pending).not.toContain(MARISOL_STUDENT);
  });
});

const MIRA_STUDENT = makeEducationCreditStudentFactKey("mira");
const MIRA_1098T = makeForm1098TFactKey("second-college", "mira");
const miraSsn = valueIn<DependentFactValue>(lini, makeDependentFactKey("mira")).ssn!;
const mira1098T = { ...dara1098T, studentName: "Mira Thornbury", studentTin: "XXX-XX-8871" };
const miraStudent = {
  ...daraStudent,
  studentName: mira1098T.studentName,
  studentSsn: miraSsn,
  institutions: [{ form1098TKey: MIRA_1098T, received2024Form1098TBox7: false }],
};

const decline = (key: string, studentTin: string, studentSsn: string) => ({
  leftOut: { [key]: { studentTin, studentSsn } },
});

describe("leaving out a statement whose number is also on this return (26 USC 25A(e))", () => {
  const filer = "666-01-2222";
  it.each([
    ["the filer's whole number", filer, filer],
    ["Mira's last four digits", mira1098T.studentTin, miraSsn],
  ])("Soren's school printed %s: ask once, then keep Dara's credit", (_, studentTin, ssn) => {
    const facts = {
      "identity.ssn": filer,
      [SOREN_1098T]: { ...soren1098T, studentTin },
    };
    expect(evaluate({ ...facts, [SOREN_STUDENT]: false }).pending).toEqual([SOREN_STUDENT]);
    const run = evaluate({ ...facts, [SOREN_STUDENT]: decline(SOREN_1098T, studentTin, ssn) });
    expect(run).toMatchObject({
      credits: DARA_ALONE,
      students: [DARA_STUDENT],
      pending: [],
      ready: true,
    });
  });

  const noDara = decline(COLLEGE_1098T_KEY, dara1098T.studentTin!, daraStudent.studentSsn);
  it("the filer declines the only student's credit", () => {
    const run = evaluate({ [DARA_STUDENT]: noDara });
    expect(run).toMatchObject({ files: false, credits: WAITS, pending: [], ready: true });
  });

  it("the filer declines Mira's credit alone", () => {
    const run = evaluate({
      [MIRA_1098T]: mira1098T,
      [MIRA_STUDENT]: decline(MIRA_1098T, mira1098T.studentTin, miraSsn),
    });
    expect(run).toMatchObject({
      credits: DARA_ALONE,
      students: [DARA_STUDENT],
      pending: [],
      ready: true,
    });
  });

  it("a confirmed no leaves the box 4 recapture question open", () => {
    const run = evaluate({
      [COLLEGE_1098T_KEY]: { ...dara1098T, box4: 900 },
      [DARA_STUDENT]: noDara,
    });
    expect(run.pending).toEqual([FEDERAL_RETURN_KEYS.educationCreditRecapture]);
  });

  it("asks again when the school corrects the number to Dara's", () => {
    const run = evaluate({
      "identity.ssn": filer,
      [DARA_STUDENT]: decline(COLLEGE_1098T_KEY, filer, filer),
    });
    expect(run).toMatchObject({ pending: [DARA_STUDENT], ready: false });
  });

  it("asks again when the same last four now match a different person", () => {
    const run = evaluate({
      [DARA_STUDENT]: noDara,
      [DARA]: undefined,
      "identity.ssn": "666-02-8873",
    });
    expect(run.pending).toContain(DARA_STUDENT);
  });

  it("a no covers only the confirmed statements, even at the same number", () => {
    const school = makeForm1098TFactKey("new-college", "dara");
    const facts = { [school]: dara1098T, [DARA_STUDENT]: noDara };
    expect(evaluate(facts).pending).toEqual([DARA_STUDENT]);
    const both = { leftOut: { ...noDara.leftOut, [school]: noDara.leftOut[COLLEGE_1098T_KEY] } };
    expect(evaluate({ ...facts, [DARA_STUDENT]: both })).toMatchObject({
      files: false,
      ready: true,
    });
  });
});

/*
 * Each student's 2,100 + 2,200 + 250 reaches the $4,000 cap. Two credits of 2,500
 * give 2,000 refundable and 3,000 limited to the tax on 26,375 (2025 HOH table).
 */
const TWO_STUDENTS = [2000, 2825];
const SECOND = makeEducationCreditStudentFactKey("dara-second");
const otherSchool = {
  name: "Second College",
  ein: "00-0000123",
  received2025Form1098T: true,
  received2024Form1098TBox7: false,
};

describe("Part III leaves every disputed record open, in any order", () => {
  // Add Dara with the other student records so their insertion order is the one under test.
  const base = { ...lini, facts: lini.facts.filter((fact) => fact.key !== DARA_STUDENT) };
  const pair = {
    [DARA_STUDENT]: daraStudent,
    [SECOND]: { ...daraStudent, institutions: [otherSchool] },
  };

  it.each([true, false])("two records for Dara, original first: %s", (first) => {
    const facts = first ? pair : { [SECOND]: pair[SECOND], [DARA_STUDENT]: daraStudent };
    const run = evaluate(facts, { base });
    expect(run.pending).toEqual([DARA_STUDENT, SECOND]);
    expect(run).toMatchObject({ credits: WAITS, students: [], line20: undefined, ready: false });
  });

  // A and B give Dara's number. B and C name the same statement, which has no printed TIN.
  const records = {
    A: [DARA_STUDENT, daraStudent],
    B: [SECOND, { ...daraStudent, institutions: miraStudent.institutions }],
    C: [MIRA_STUDENT, miraStudent],
  };
  it.each(["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"])("overlap %s: ask all three", (order) => {
    const rows = [...order].map((key) => records[key as keyof typeof records]);
    const facts = {
      [MIRA_1098T]: { ...mira1098T, studentTin: undefined },
      ...Object.fromEntries(rows),
    };
    const run = evaluate(facts, { base });
    expect(run.pending).toEqual([DARA_STUDENT, SECOND, MIRA_STUDENT]);
    expect(run).toMatchObject({ credits: WAITS, students: [], line20: undefined, ready: false });
    const settled = evaluate({ ...facts, [SECOND]: false }, { base });
    const students =
      order.indexOf("A") < order.indexOf("C")
        ? [DARA_STUDENT, MIRA_STUDENT]
        : [MIRA_STUDENT, DARA_STUDENT];
    expect(settled).toMatchObject({ credits: TWO_STUDENTS, students, pending: [], ready: true });
  });

  it("prints only the undisputed student and waits to add the credits", () => {
    const facts = { ...pair, [MIRA_STUDENT]: miraStudent, [MIRA_1098T]: mira1098T };
    expect(evaluate(facts)).toMatchObject({
      students: [MIRA_STUDENT],
      line20: miraStudent.studentName,
      credits: WAITS,
      ready: false,
    });
    expect(evaluate({ ...facts, [SECOND]: false })).toMatchObject({
      credits: TWO_STUDENTS,
      ready: true,
    });
  });

  it("two blank statement keys do not name the same statement", () => {
    const institutions = [{ ...otherSchool, form1098TKey: "" }];
    const run = evaluate({
      [COLLEGE_1098T_KEY]: undefined,
      [DARA_STUDENT]: { ...daraStudent, institutions },
      [MIRA_STUDENT]: { ...miraStudent, institutions },
    });
    expect(run).toMatchObject({ pending: [], ready: true, credits: TWO_STUDENTS });
  });

  it("two mentions by one student still give one Part III and one credit", () => {
    const institutions = [...daraStudent.institutions, ...daraStudent.institutions];
    const run = evaluate({ [DARA_STUDENT]: { ...daraStudent, institutions } });
    expect(run).toMatchObject({
      students: [DARA_STUDENT],
      pending: [],
      ready: true,
      credits: DARA_ALONE,
    });
  });

  it("keeps Form 8862 open when only a prior AOTC denial requires it", () => {
    const facts = {
      ...pair,
      [EIC_KEYS.deniedInEarlierYear]: false,
      [FORM_8862_KEYS.ctcDeniedInEarlierYear]: false,
    };
    expect(evaluate(facts).recertification).toEqual({
      files: true,
      box: undefined,
      firstStudent: undefined,
    });
    expect(evaluate({ ...facts, [SECOND]: false }).recertification).toEqual({
      files: true,
      box: true,
      firstStudent: daraStudent.studentName,
    });
  });
});
