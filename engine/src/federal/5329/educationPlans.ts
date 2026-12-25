/*
 * 2025 Pub. 970 ch. 7, Figuring the Taxable Portion of a Distribution.
 * A single pool of adjusted expenses per beneficiary, even across plans.
 */
import {
  getEducationCreditStudentFacts,
  isForm1099QFactKey,
  makeEducationCreditStudentFactKey,
  qtpExpenses,
  qtpStudentPrefix,
  saved1099Q,
  savedQtpStudent,
  SPOUSE_KEYS,
  studentLoanInterestForms,
  type Form1099QFactValue,
  type IraOwner,
  type QtpStudent,
} from "../../facts/index.js";
import { atLeast, formatDollars, roundDollars, roundToPlaces, sum } from "../../money.js";
import { filingStatusOf, text, type ResolverInputs } from "../../resolverInputs.js";
import { ssnOf } from "../../values.js";
import type { Form8863Figured, StudentPartIII } from "../8863/filingInfo.js";
import { LLC_EXPENSE_LIMIT } from "../8863/lines.js";
import { resolve8863Info } from "../8863/resolveInfo.js";

interface Share {
  income: number;
  excepted: number;
}
export interface EducationLines extends Share {
  subject: number;
  tax: number;
}
type Shares = Record<IraOwner, Share>;
export interface QtpWorksheet {
  federal: Shares;
  california: Shares;
  otherRecipients: { student: string; income: number; californiaIncome: number }[];
  creditUsed: boolean;
  pending: string[];
  reason?: string;
}

const shares = (): Shares => ({
  taxpayer: { income: 0, excepted: 0 },
  spouse: { income: 0, excepted: 0 },
});
const specialReasons = {
  beneficiary_change: "A change of beneficiary",
  refund_recontributed: "A refund recontributed within 60 days",
  death_or_disability: "A beneficiary's death or disability",
  new_2025_expenses: "New school or credential costs for distributions after July 4, 2025",
  rollover: "A rollover",
  other:
    "Another special distribution, including a military academy, a sibling loan or overlapping deductions",
};

/*
 * R&TC §17140.3(e) adopts IRC §529(c)(8) and (9) from 2021. School tuition
 * does not qualify in CA. Pub. L. 119-21 §70413(b)(2) raises the cap in 2026.
 */
const FEDERAL = { schoolLimit: 10000 };
const CALIFORNIA = { schoolLimit: 0 };
function qualified(costs: QtpStudent, rules: typeof FEDERAL) {
  const lifetimeLeft = atLeast(0, 10000 - (costs.priorLoan ?? 0));
  return sum(
    costs.tuitionAndFees,
    costs.roomAndBoard,
    costs.supplies,
    costs.apprenticeship,
    Math.min(costs.k12Tuition ?? 0, rules.schoolLimit),
    Math.min(costs.loan ?? 0, lifetimeLeft),
  );
}

/*
 * DECISION (2026-12-25, by the author, 5329-5): Pub. 970 ch. 7 uses "the total
 * of all QTP distributions". IRC §529(c)(3)(A) taxes the "distributee".
 * Use one expense fraction for the year and apply it to each recipient's
 * own earnings, preserving both box 2 and §529(c)(3)(B)(ii)'s ratio.
 */
function share(
  earnings: number,
  gross: number,
  costs: QtpStudent,
  credit: number,
  rules: typeof FEDERAL,
): Share {
  const before = atLeast(0, qualified(costs, rules) - costs.taxFreeAssistance);
  const adjusted = atLeast(0, before - credit);
  const excess = atLeast(0, gross - adjusted);
  /*
   * §530(d)(4)(B)(iii),(v) via §529(c)(6). Count only the excess caused by the
   * credit and the part actually withdrawn on account of tax-free assistance.
   */
  const ordinary = atLeast(0, gross - before - (costs.scholarshipWithdrawal ?? 0));
  return {
    income: (earnings * excess) / gross,
    excepted: (earnings * (excess - ordinary)) / gross,
  };
}

function formProblem(form: Form1099QFactValue) {
  if (form.box5 === "able") return "Form 1099-QA (ABLE account) needs separate review.";
  if (form.box5 === "coverdell")
    return "A Coverdell ESA requires its own worksheet and allocation with any QTP.";
  if (form.box4b) return "A transfer to a Roth IRA needs separate federal and California review.";
  if (form.box4a) return "A trustee-to-trustee transfer needs separate review.";
  if (form.box7 === 4 || form.box7 === 5)
    return "A distribution for disability or death needs separate review.";
  if (form.box7 && form.box7 !== 1)
    return "A special Form 1099-Q distribution code needs separate review.";
  if (
    !form.box1 ||
    form.box2 === undefined ||
    form.box2 < 0 ||
    form.box2 > form.box1 ||
    (form.box3 !== undefined && Math.abs(form.box2 + form.box3 - form.box1) > 0.005)
  )
    return "Check Form 1099-Q boxes 1–3 and confirm earnings with the plan.";
  return undefined;
}

function stop(result: QtpWorksheet, key: string, reason: string) {
  result.pending.push(key);
  result.reason ??= reason;
}

type Entry = { paper: Form1099QFactValue; recipient: QtpStudent["forms"][number]["recipient"] };

function printedTin(paper: Form1099QFactValue) {
  const tin = ssnOf(paper.recipient.ssn);
  return tin === "000000000" ? undefined : tin;
}

/*
 * The recipient can be the filer, a spouse, or someone on a different return.
 * Box 6 identifies a nonbeneficiary. A payment to the school goes to the student
 * (2025 Form 1099-Q instructions, Recipient's Name and TIN).
 */
function recipientConflict(inputs: ResolverInputs, entry: Entry, studentSsn?: string) {
  const { paper, recipient } = entry;
  if (recipient === "spouse" && filingStatusOf(inputs) !== "married_filing_jointly") return true;
  const printed = printedTin(paper);
  if (!printed) return false;
  const taxpayer = ssnOf(text(inputs, "identity.ssn"));
  const spouse = ssnOf(text(inputs, SPOUSE_KEYS.ssn));
  if (studentSsn && paper.box6 === (printed === studentSsn)) return true;
  if (recipient === "taxpayer") return taxpayer !== undefined && printed !== taxpayer;
  if (recipient === "spouse") return spouse !== undefined && printed !== spouse;
  return (
    printed === taxpayer ||
    (printed === spouse && filingStatusOf(inputs) === "married_filing_jointly")
  );
}

/* A cent can distinguish the answers even when the printed dollar amounts match. */
function statedAmount(amount: number) {
  const [whole, cents] = String(roundToPlaces(amount, 2)).split(".");
  return "$" + formatDollars(Number(whole)) + (cents ? "." + cents.padEnd(2, "0") : "");
}

/*
 * Pub. 970 ch. 7 reduces costs by "any tax-free educational assistance".
 * Compare the student's answers before the credit caps. IRC §529(c)(3)(B)(v)
 * points to §25A(g)(2): aid allocated to each term (Form 8863 worksheet 2a
 * and 2b). The plan asks for tuition net of refunds (2c), apart from supplies.
 * Its totals can cover more than the terms used for the credit.
 */
function creditQuestion(inputs: ResolverInputs, part: StudentPartIII, costs: QtpStudent) {
  const student = getEducationCreditStudentFacts(inputs.facts).find(
    (row) => row.key === part.factKey,
  );
  const terms = student?.value.academicPeriods;
  if (
    !terms?.length ||
    terms.some(
      (term) =>
        !Number.isFinite(term.tuitionAndFeesPaid) || !Number.isFinite(term.taxFreeAssistance),
    )
  )
    return `What were ${part.name}'s tuition and tax-free aid for each Form 8863 term, including zeros?`;

  const aid = sum(
    ...terms.map((term) => sum(term.taxFreeAssistance, term.taxFreeAssistanceAfter2025)),
  );
  const tuition = sum(
    ...terms.map((term) => atLeast(0, term.tuitionAndFeesPaid - (term.refunds ?? 0))),
  );
  const differences: string[] = [];
  function compare(kind: string, plan: number, credit: number) {
    if (roundToPlaces(plan, 2) < roundToPlaces(credit, 2))
      differences.push(
        `${statedAmount(plan)} in ${kind} for Form 1099-Q but ${statedAmount(credit)} for Form 8863`,
      );
  }
  compare("tax-free aid", costs.taxFreeAssistance, aid);
  compare("tuition and fees", costs.tuitionAndFees, tuition);
  if (differences.length)
    return `For ${part.name}, you reported ${differences.join(" and ")}. Which answers should we correct?`;
}

function forStudent(
  inputs: ResolverInputs,
  result: QtpWorksheet,
  figured: Form8863Figured | undefined,
  key: string,
  costs: QtpStudent,
  entries: Entry[],
  seen: Set<string>,
) {
  const student = key.slice(qtpStudentPrefix.length);
  /*
   * A printed beneficiary TIN can link an existing student even if the
   * answers use a different name. Do not assign a parent's TIN to a child.
   */
  const tins = new Set(
    entries.flatMap(({ paper }) => {
      const tin = printedTin(paper);
      return !paper.box6 && tin ? [tin] : [];
    }),
  );
  const [tin] = tins;
  const matches =
    figured?.students.filter(
      (candidate) =>
        candidate.factKey === makeEducationCreditStudentFactKey(student) ||
        (tin && candidate.ssn === tin),
    ) ?? [];
  const [part] = matches;
  const identity = part?.ssn ?? tin;
  if (
    tins.size > 1 ||
    matches.length > 1 ||
    entries.some((entry) => recipientConflict(inputs, entry, identity))
  )
    return stop(result, key, "Confirm the Form 1099-Q recipient and designated beneficiary.");
  if (identity) {
    if (seen.has(identity))
      return stop(
        result,
        key,
        "Combine this student's Form 1099-Q expenses and distributions once.",
      );
    seen.add(identity);
  }
  if ((part && costs.noCreditHere) || (!part && figured?.students.length && !costs.noCreditHere))
    return stop(
      result,
      key,
      "Which Form 8863 student is this? Confirm if this student is not on that form.",
    );
  const question = part && creditQuestion(inputs, part, costs);
  if (question) return stop(result, key, question);
  if (costs.loan && costs.priorLoan === undefined)
    return stop(
      result,
      key,
      "How much of this student's lifetime loan limit was used in earlier years?",
    );
  if (
    costs.loan &&
    costs.loanInterestOverlap !== false &&
    studentLoanInterestForms(inputs.facts).some((form) => form.box1 > 0)
  )
    return stop(
      result,
      key,
      "Check Form 1098-E. Do not deduct interest paid with tax-free plan earnings.",
    );
  const gross = sum(...entries.map((entry) => entry.paper.box1));
  if (
    (costs.taxFreeAssistance && costs.scholarshipWithdrawal === undefined) ||
    (costs.scholarshipWithdrawal ?? 0) > Math.min(costs.taxFreeAssistance, gross)
  )
    return stop(result, key, "How much was withdrawn because of tax-free educational assistance?");
  if (figured?.totalsWait || part?.waits || (figured?.aotcBarred && part?.americanOpportunity))
    return stop(result, key, "Resolve the student's Form 8863 credit before figuring Form 1099-Q.");
  if (
    part?.line31 &&
    figured &&
    figured.line10 > LLC_EXPENSE_LIMIT &&
    figured.students.filter((candidate) => candidate.line31).length > 1
  )
    return stop(
      result,
      key,
      "Allocate the lifetime learning credit's expense limit among its students.",
    );
  const local = part?.americanOpportunity?.line27 ?? Math.min(part?.line31 ?? 0, LLC_EXPENSE_LIMIT);
  if (local && inputs.qtpCredit === "review")
    return stop(
      result,
      key,
      "Form 8863 and Form 1099-Q affect each other's income limit. Review the credit before filing.",
    );
  const used = inputs.qtpCredit === "none" ? 0 : local;
  if (used && costs.otherCreditExpenses)
    return stop(result, key, "Check which return claims this student's education credit.");
  result.creditUsed ||= used > 0;
  const credit = used + costs.otherCreditExpenses;
  for (const recipient of ["taxpayer", "spouse", "other"] as const) {
    const own = entries.filter((entry) => entry.recipient === recipient);
    if (!own.length) continue;
    const earnings = sum(...own.map((entry) => entry.paper.box2));
    const federal = share(earnings, gross, costs, credit, FEDERAL);
    const california = share(earnings, gross, costs, credit, CALIFORNIA);
    if (recipient === "other") {
      result.otherRecipients.push({
        student,
        income: roundDollars(federal.income),
        californiaIncome: roundDollars(california.income),
      });
    } else {
      for (const [total, amount] of [
        [result.federal[recipient], federal],
        [result.california[recipient], california],
      ]) {
        total.income += amount.income;
        total.excepted += amount.excepted;
      }
    }
  }
}

/*
 * Only live documents participate. A changed reference cannot spend an earlier
 * answer, and the same reference can never consume two students' expenses.
 */
export function educationPlans(inputs: ResolverInputs): QtpWorksheet | undefined {
  const documents = inputs.facts.filter(
    (fact) => isForm1099QFactKey(fact.key) && fact.value !== null,
  );
  if (!documents.length) return undefined;
  const result: QtpWorksheet = {
    federal: shares(),
    california: shares(),
    otherRecipients: [],
    pending: [],
    creditUsed: false,
  };
  const answers = inputs.facts.flatMap((fact) => {
    if (!fact.key.startsWith(qtpStudentPrefix)) return [];
    const parsed = savedQtpStudent.safeParse(fact.value);
    return parsed.success ? [{ key: fact.key, costs: parsed.data }] : [];
  });
  const byStudent = new Map<string, Entry[]>();
  for (const doc of documents) {
    const ask = "education.qtp_for." + doc.key;
    const parsed = saved1099Q.safeParse(doc.value);
    if (!parsed.success) {
      stop(result, ask, "Check the recorded Form 1099-Q and its recipient.");
      continue;
    }
    const paper = parsed.data;
    const problem = formProblem(paper);
    if (problem) {
      stop(result, ask, problem);
      continue;
    }
    const links = answers.flatMap((answer) =>
      answer.costs.forms
        .filter((form) => form.key === doc.key && form.record === paper.record)
        .map((form) => ({ key: answer.key, recipient: form.recipient })),
    );
    if (links.length !== 1) {
      stop(result, ask, "Confirm this Form 1099-Q's student, recipient and 2025 expenses once.");
      continue;
    }
    const { key, recipient } = links[0];
    const group = byStudent.get(key) ?? [];
    group.push({ paper, recipient });
    byStudent.set(key, group);
  }
  const figured = resolve8863Info(inputs).form8863;
  const seen = new Set<string>();
  for (const { key, costs } of answers) {
    const entries = byStudent.get(key);
    if (!entries) continue;
    if (entries.length !== costs.forms.length) {
      stop(
        result,
        key,
        "Reconfirm costs for the remaining Form 1099-Q statements after a change or removal.",
      );
      continue;
    }
    if (costs.special !== "none") {
      stop(result, key, specialReasons[costs.special] + " needs separate review.");
      continue;
    }
    const parsed = qtpExpenses.safeParse(costs);
    if (!parsed.success) {
      stop(
        result,
        key,
        "Confirm tuition, room and board, tax-free help and education credit expenses on other returns, including zeros.",
      );
      continue;
    }
    forStudent(inputs, result, figured, key, { ...parsed.data, forms: costs.forms }, entries, seen);
  }
  return result;
}

export const incomeOnReturn = (shares: Shares) =>
  roundDollars(shares.taxpayer.income + shares.spouse.income);
export function educationLines(share: Share, rate: number): EducationLines | undefined {
  const income = roundDollars(share.income);
  if (!income) return undefined;
  const excepted = roundDollars(share.excepted);
  const subject = income - excepted;
  return { income, excepted, subject, tax: roundDollars(subject * rate) };
}
