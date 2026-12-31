/*
 * The students this return can take a credit for: "you, your spouse, or a
 * dependent you claim on your tax return"
 * (irs-8863-inst-2025::sec::who-can-claim-an-education-credit::b01; 26 U.S.C.
 * 25A(f)(1)(A)). For anyone else "only the student can claim the credit", or
 * the person who claims the student.
 */

import {
  claimantOf,
  form1098TStudentSlug,
  getClaimedDependentFacts,
  getEducationCreditStudentFacts,
  getForm1098TFactKeys,
  isStudentLeftOut,
  makeEducationCreditStudentFactKey,
  readForm1098TFact,
  SPOUSE_KEYS,
  type EducationCreditStudentFact,
  type StudentTinConfirmation,
} from "../../facts/index.js";
import { text, type ResolverInputs } from "../../resolverInputs.js";
import { ssnOf, type SSN } from "../../values.js";

const TAX_YEAR = 2025;
/* A payer may print only the last four digits of a number ("XXX-XX-8873"). */
const PRINTED_DIGITS = 4;

/* A student on the return, with the number page 1 shows. */
export interface StudentOnReturn {
  fact: EducationCreditStudentFact;
  ssn: SSN;
}

/* The SSNs or other TINs on page 1: the filer, the spouse on a joint return, the dependents claimed. */
function numbersOnReturn(inputs: ResolverInputs, joint: boolean): SSN[] {
  const dependents = getClaimedDependentFacts(inputs.facts, TAX_YEAR, claimantOf(inputs));
  const numbers = [
    text(inputs, "identity.ssn"),
    joint ? text(inputs, SPOUSE_KEYS.ssn) : undefined,
    ...dependents.map(({ dependent }) => dependent.ssn ?? dependent.tin),
  ];
  return [...new Set(numbers.map(ssnOf).filter((number) => number !== undefined))];
}

/* A blank, all zeros or fewer than four digits cannot identify a student. */
function studentDigits(stated: unknown): string | undefined {
  const digits = String(stated ?? "").replace(/\D/g, "");
  return digits.length >= PRINTED_DIGITS && /[1-9]/.test(digits) ? digits : undefined;
}

/*
 * The one number on the return that is the student's: line 21 is the number "as
 * shown on page 1 of your tax return" (line-21::b01). A whole number must be the
 * same; a masked one needs its last four digits. A name does not decide: a
 * parent and a child can share one.
 */
function numberOnReturn(numbers: ReadonlyArray<SSN>, stated: unknown): SSN | undefined {
  const digits = studentDigits(stated);
  if (digits === undefined) return undefined;
  const found = numbers.filter((number) => number.endsWith(digits));
  return found.length === 1 ? found[0] : undefined;
}

/* The same evidence settles a mismatch and a choice to leave a match out. */
function confirmed(
  pair: StudentTinConfirmation | undefined,
  printed: string | undefined,
  ssn: SSN,
): boolean {
  return (
    studentDigits(pair?.studentTin) === studentDigits(printed) && ssnOf(pair?.studentSsn) === ssn
  );
}

/*
 * A mismatch asks whose statement it is. Line 21 takes the number on the
 * return (irs-8863-inst-2025::sec::line-21::b01), so the filer can confirm
 * the link without changing the statement. Ask again if either number changes.
 */
function conflictsWithStatement(
  inputs: ResolverInputs,
  fact: EducationCreditStudentFact,
  ssn: SSN,
): boolean {
  return fact.value.institutions.some(({ form1098TKey }) => {
    if (!form1098TKey) return false;
    const printed = readForm1098TFact(inputs.factByKey, form1098TKey)?.studentTin;
    const digits = studentDigits(printed);
    if (digits === undefined || ssn.endsWith(digits)) return false;
    return !confirmed(fact.value.confirmedTinMismatches?.[form1098TKey], printed, ssn);
  });
}

/*
 * A plain no can predate a new dependent. When a statement matches someone
 * now, ask once about that match. The filer can still decline this student's
 * credit (26 U.S.C. 25A(e)) or confirm the statement belongs to someone else.
 */
function leftOut(
  answer: unknown,
  key: string,
  printed: string | undefined,
  numbers: SSN[],
): boolean {
  if (answer !== false && !isStudentLeftOut(answer)) return false;
  const match = numberOnReturn(numbers, printed);
  return (
    match === undefined || (answer !== false && confirmed(answer.leftOut?.[key], printed, match))
  );
}

/* One Part III per student. Repeating a statement inside one record is not a conflict. */
function sharesNumberOrStatement(student: StudentOnReturn, candidates: StudentOnReturn[]): boolean {
  const statements = new Set(student.fact.value.institutions.map((each) => each.form1098TKey));
  return candidates.some(
    (other) =>
      other !== student &&
      (other.ssn === student.ssn ||
        other.fact.value.institutions.some(
          ({ form1098TKey }) => !!form1098TKey && statements.has(form1098TKey),
        )),
  );
}

/* Ask about every unsettled record. Only undisputed students go on the draft, in their recorded order. */
export function studentsOnReturn(
  inputs: ResolverInputs,
  joint: boolean,
): { onReturn: StudentOnReturn[]; unplaced: string[] } {
  const numbers = numbersOnReturn(inputs, joint);
  const facts = getEducationCreditStudentFacts(inputs.facts);
  const candidates: StudentOnReturn[] = [];
  const unplaced = new Set<string>();
  for (const fact of facts) {
    const ssn = numberOnReturn(numbers, fact.value.studentSsn);
    if (ssn === undefined || conflictsWithStatement(inputs, fact, ssn)) {
      unplaced.add(fact.key);
    } else {
      candidates.push({ fact, ssn });
    }
  }

  // Check the full list: a record disputed by one student can also share a statement with another.
  const onReturn: StudentOnReturn[] = [];
  for (const student of candidates) {
    if (sharesNumberOrStatement(student, candidates)) unplaced.add(student.fact.key);
    else onReturn.push(student);
  }
  const named = new Set(
    facts.flatMap((fact) => fact.value.institutions.map((each) => each.form1098TKey)),
  );
  for (const key of getForm1098TFactKeys(inputs.facts)) {
    if (named.has(key)) continue;
    const student = makeEducationCreditStudentFactKey(form1098TStudentSlug(key) ?? "");
    const printed = readForm1098TFact(inputs.factByKey, key)?.studentTin;
    if (!leftOut(inputs.factByKey.get(student), key, printed, numbers)) unplaced.add(student);
  }
  return { onReturn, unplaced: [...unplaced] };
}
