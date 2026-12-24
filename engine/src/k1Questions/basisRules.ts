/*
 * What the owner put in and took on: the basis, loans to an S corporation, the
 * amounts at risk, losses held back in earlier years, and what of them is
 * qualified business income. The questions name the line of last year's return
 * that has the number.
 */

import type { K1Section163jAnswers, StockBasisAdjustments } from "../facts/index.js";
import { section199AStatementsOf } from "../facts/index.js";
import { activityLosses } from "../federal/passThrough/atRisk.js";
import { needsForm7203 } from "../federal/passThrough/basis.js";
import { adjustmentsUnstated, k1ReportsLoans } from "../federal/passThrough/basisAnswers.js";
import { loanAnswersOf } from "../federal/passThrough/debtBasis.js";
import { hasCarriedBasisLoss } from "../federal/passThrough/items.js";
import { isLossOrDeduction, RENTAL_TYPES } from "../federal/passThrough/itemTypes.js";
import {
  basisFromZero,
  interestEnded,
  isPartnerLossItem,
  liabilitiesDecreased,
  partnerDebtsOf,
} from "../federal/passThrough/partnerBasis.js";
import { isPubliclyTraded } from "../federal/passThrough/publiclyTraded.js";
import { formatDollars, roundDollars, sum } from "../money.js";
import {
  atRiskKeyOf,
  has,
  hasActivity,
  holdingKeyOf,
  isPartner,
  isShareholder,
  isTrust,
  ofHolding,
  stockBasisKeyOf,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

/* The owner's basis limits or taxes something on this K-1 (limits.ts basisLimit). */
function basisMatters(k1: K1Case): boolean {
  const { entity } = k1;
  if (isTrust(k1)) return false;
  if (isShareholder(k1)) return needsForm7203(entity);
  return (
    /* Form 8990 runs the basis worksheet for the first of these (8990/basisLimit.ts). */
    has(k1, "excess_business_interest_expense", "distribution") ||
    entity.items.some(isPartnerLossItem) ||
    hasCarriedBasisLoss(entity.holding) ||
    liabilitiesDecreased(entity) ||
    interestEnded(entity)
  );
}

/* The basis at the start, or what was put in, can change a line: a partner's income alone may cover everything. */
const startMatters = (k1: K1Case) =>
  basisMatters(k1) && !(isPartner(k1) && basisFromZero(k1.entity) !== undefined);

/*
 * The basis has the share of the debts in it (usc-26-2025::sec::s752::a), and the
 * paper most owners have, a sales schedule or the capital account, leaves it out.
 */
function debtsInTheBasis({ entity }: K1Case): string {
  const { start = 0 } = partnerDebtsOf(entity) ?? {};
  if (start === 0) return "";
  const debts = `$${formatDollars(start)}`;
  return ` It counts your share of the partnership's debts, ${debts} on January 1 (item K1, Beginning). If your paper leaves the debts out, as a sales schedule does, say so and add the ${debts}.`;
}

const hasLoss = ({ entity }: K1Case) =>
  entity.items.some((item) => isLossOrDeduction(item.type, item.amount));

const loansOf = ({ holding }: K1Case) => sum(holding.loanBalanceAtStart, holding.newLoans);

/* Form 7203 waits for each loan (debtBasis.ts): the K-1 shows a loan or a repayment that no answer explains. */
function loansUnknown({ entity }: K1Case): boolean {
  const repaid = sum(
    ...entity.items
      .filter(({ type }) => type === "loan_repayment")
      .map(({ amount }) => Math.abs(amount ?? 0)),
  );
  const loans = loanAnswersOf(entity, repaid, k1ReportsLoans(entity));
  return loans !== undefined && "waitingOn" in loans && loans.waitingOn === "stockBasis";
}

/* The K-1's item I says that there are no loans. */
const itemIIsPrinted = ({ entity: { k1 } }: K1Case) =>
  k1.form === "1120-S" && (k1.loansAtStart !== undefined || k1.loansAtEnd !== undefined);

/* A line of Form 7203 that only the shareholder or the K-1's statement gives (basisAnswers.ts). */
const ADJUSTMENTS: Readonly<Partial<Record<keyof StockBasisAdjustments, string>>> = {
  businessCreditReduction:
    "Some credits lower your stock basis. Does the K-1's statement give an amount for that (Form 7203, line 8c)? 0 if it gives none.",
  creditRecapture:
    "The K-1 takes back a credit from an earlier year, which can raise your stock basis. Does the K-1's statement give an amount for that (Form 7203, line 3l)? 0 if it gives none.",
  excessDepletion:
    "Does the K-1's statement say that your depletion so far is more than your share of the property's basis, and by how much (Form 7203, line 3j)? 0 if it does not.",
  oilAndGasDepletion:
    "How much oil and gas depletion from this corporation do you deduct for 2025, up to your share of the property's basis (Form 7203, line 8b)? 0 if none.",
  cfcInclusions:
    "Does the Schedule K-3 make you report income of a foreign corporation that this corporation owns (subpart F or GILTI income)? How much? 0 if none.",
};

const adjustmentRules = Object.entries(ADJUSTMENTS).map(([name, text]): QuestionRule => {
  const field = name as keyof StockBasisAdjustments;
  return {
    fields: [`stockBasis.adjustments.${field}`],
    factKey: stockBasisKeyOf,
    open: ({ entity }) => adjustmentsUnstated(entity).includes(field),
    text,
  };
});

const heldBack = ({ holding }: K1Case) =>
  sum(holding.carriedLosses?.passive, ...Object.values(holding.carriedLosses?.atRisk ?? {}));

/* How many of a business, a rental of real estate and another rental the K-1 has an amount of this year. */
const activityCount = (k1: K1Case) =>
  (["ordinary_business_income", ...RENTAL_TYPES] as const).filter((type) => hasActivity(k1, type))
    .length;

/* Last year's passive loss needs its split by activity, or the split does not add up (passiveGroups.ts). */
function splitMissing(k1: K1Case): boolean {
  const { passive = 0, passiveByItem } = k1.holding.carriedLosses ?? {};
  if (passive <= 0) return false;
  if (passiveByItem === undefined) return activityCount(k1) !== 1 && !isPubliclyTraded(k1.entity);
  return roundDollars(sum(...Object.values(passiveByItem))) !== roundDollars(passive);
}

/* The statement gives QBI, or a publicly traded partnership's qualified PTP income, which is all that such a one prints. */
const hasQbiStatement = ({ entity }: K1Case) =>
  section199AStatementsOf(entity.k1).some(
    (each) => each.qualifiedBusinessIncome !== undefined || each.qualifiedPtpIncome !== undefined,
  );

const PTP_LOSS_RECORD =
  "this is a publicly traded partnership, so its passive loss is not on Form 8582 but on a worksheet of its own";

const QBI_FORMS = ["form-8995", "form-8995-a"];
const FORM_8990 = ["form-8990"];

/* A Form 8990 answer of the holding (8990/ownerItems.ts), asked only while that form waits. */
const interestLimit = (
  field: keyof K1Section163jAnswers,
  needed: (k1: K1Case) => boolean,
  text: string,
) =>
  ofHolding(
    [`section163j.${field}`],
    (k1) =>
      k1.formWaits(FORM_8990, holdingKeyOf(k1)) &&
      k1.holding.section163j?.[field] === undefined &&
      needed(k1),
    text,
  );

const hasDetail = (k1: K1Case, detail: string) =>
  k1.entity.items.some((item) => item.detail === detail);

export const BASIS_RULES: ReadonlyArray<QuestionRule> = [
  ofHolding(
    ["allInvestmentAtRisk"],
    (k1) =>
      !isTrust(k1) &&
      k1.holding.allInvestmentAtRisk === undefined &&
      (activityLosses(k1.entity.items).length > 0 || hasCarriedBasisLoss(k1.holding)),
    "Is all of the money that you have in this investment money that you could really lose? Say no if a part of it is a loan that nobody could make you pay back, is borrowed from another owner, or is covered by a guarantee or an agreement that limits your loss. A bank loan on real estate counts as money that you could lose.",
  ),
  {
    fields: ["atRisk.simplified"],
    factKey: atRiskKeyOf,
    open: ({ entity }) =>
      entity.atRisk?.simplified === undefined && entity.atRisk?.detailed === undefined,
    text: "Part of your investment is not at risk, so Form 6198 needs three amounts. What was your basis in this business on January 1, 2025? In 2025, what did you put in, with new loans for it that you must pay back yourself? And what did you take out in 2025, with the part of that basis that you are not liable for?",
  },
  ofHolding(
    ["partnershipBasisAtStart"],
    (k1) => isPartner(k1) && k1.holding.partnershipBasisAtStart === undefined && startMatters(k1),
    (k1) =>
      `What was your tax basis in this partnership on January 1, 2025? It is the last line (18) of the basis worksheet with last year's return. It is not the capital account in item L of the K-1.${debtsInTheBasis(k1)} If you bought in during 2025, it is 0.`,
  ),
  ofHolding(
    ["stockBasisAtStart"],
    (k1) => isShareholder(k1) && k1.holding.stockBasisAtStart === undefined && basisMatters(k1),
    "What was your stock basis in this corporation on January 1, 2025? It is line 15 of last year's Form 7203. If you got the stock in 2025, it is 0.",
  ),
  ofHolding(
    ["capitalContributions"],
    (k1) => k1.holding.capitalContributions === undefined && startMatters(k1),
    (k1) =>
      isPartner(k1)
        ? "How much did you put into this partnership in 2025, or pay someone for an interest in it? Item L of the K-1 shows what you put in. 0 if nothing."
        : "How much money did you put into this corporation in 2025, or pay for its stock? A loan to the corporation does not count. 0 if nothing.",
    { always: true },
  ),
  ofHolding(
    ["stockAcquiredAs"],
    (k1) => isShareholder(k1) && k1.holding.stockAcquiredAs === undefined && basisMatters(k1),
    "How did you get the stock: as one of the first shareholders, by buying it, as an inheritance, as a gift, or in another way?",
    { always: true },
  ),
  {
    fields: ["stockBasis.stockAcquiredDescription"],
    factKey: stockBasisKeyOf,
    open: ({ holding, entity }) =>
      holding.stockAcquiredAs === "other" && !entity.stockBasis?.stockAcquiredDescription?.trim(),
    text: "In a few words, how did you get the stock?",
  },
  ofHolding(
    ["loanBalanceAtStart", "newLoans"],
    (k1) =>
      isShareholder(k1) &&
      basisMatters(k1) &&
      hasLoss(k1) &&
      !itemIIsPrinted(k1) &&
      k1.entity.stockBasis?.loans === undefined &&
      (k1.holding.loanBalanceAtStart === undefined || k1.holding.newLoans === undefined),
    "Have you lent your own money to this corporation? How much did it owe you on January 1, 2025, and how much more did you lend it during 2025? 0 and 0 if you made no loan.",
    { always: true },
  ),
  ofHolding(
    ["debtBasisAtStart"],
    (k1) =>
      isShareholder(k1) &&
      loansOf(k1) > 0 &&
      k1.holding.debtBasisAtStart === undefined &&
      k1.entity.stockBasis?.loans === undefined,
    "What was your basis in those loans on January 1, 2025? It is line 31 of last year's Form 7203. If no loss of the corporation was ever taken against the loans, it is what the corporation owed you that day.",
  ),
  {
    fields: ["stockBasis.loans"],
    factKey: stockBasisKeyOf,
    open: loansUnknown,
    text: "The K-1 shows a loan from you to the corporation, or that it paid one back. For each loan: is there a written note; how much did it owe you on January 1, 2025; how much more did you lend in 2025; how much of the loan did it pay back in 2025, interest left out; and what was your basis in the loan on January 1 (line 31 of last year's Form 7203)?",
  },
  ...adjustmentRules,
  ofHolding(
    ["foreignLiabilitiesAtStart", "foreignLiabilitiesAtEnd"],
    (k1) =>
      k1.entity.form === "8865" &&
      basisMatters(k1) &&
      (k1.holding.foreignLiabilitiesAtStart === undefined ||
        k1.holding.foreignLiabilitiesAtEnd === undefined),
    "What was your share of this partnership's debts on January 1, 2025, and on December 31, 2025? This K-1 does not print it, so ask the partnership. Give these apart: debts that no partner is liable for, bank loans on real estate that no partner is liable for, and debts that you could have to pay. Say so if there is none.",
  ),
  ofHolding(
    ["carriedLosses"],
    /* Asked of every one: a sale, or the income of another activity, lets a loss of earlier years through with nothing on this K-1. */
    (k1) => !isTrust(k1) && k1.holding.carriedLosses === undefined,
    (k1) =>
      `Did last year's return hold back a loss from this K-1? Look for its name on last year's Form 8582, Form 6198 and ${isShareholder(k1) ? "Form 7203" : "the partner's basis worksheet"}${isPubliclyTraded(k1.entity) ? ` (${PTP_LOSS_RECORD})` : ""}. How much was held back, on which form, and for which kind of loss? If you had no K-1 from it before 2025, or nothing was held back, say none.`,
    { always: true },
  ),
  ofHolding(
    ["carriedLosses.passiveByItem"],
    splitMissing,
    "How much of the loss that last year's Form 8582 held back came from the business, how much from the rental real estate, and how much from other rentals? The form has a row for each.",
  ),
  ofHolding(
    ["carriedQualifiedBusinessLoss"],
    (k1) =>
      k1.formWaits(QBI_FORMS, holdingKeyOf(k1)) &&
      k1.holding.carriedQualifiedBusinessLoss === undefined,
    "Of the business loss held back by the basis limit, how much is qualified business income (QBI)? The loss tracking worksheet of last year's Form 8995 shows it. A loss from before 2018 counts as 0.",
  ),
  ofHolding(
    ["carriedLossYears"],
    (k1) =>
      k1.formWaits(QBI_FORMS, holdingKeyOf(k1)) &&
      k1.holding.carriedQualifiedBusinessLoss !== undefined &&
      k1.holding.carriedLossYears === undefined,
    "In which years did that business loss arise? For each year: how much of it is still held back, and how much of that is qualified business income (0 for a year before 2018).",
  ),
  ofHolding(
    ["carriedPassiveQualifiedBusinessLoss"],
    (k1) =>
      k1.holding.carriedPassiveQualifiedBusinessLoss === undefined &&
      heldBack(k1) > 0 &&
      hasQbiStatement(k1),
    (k1) =>
      isPubliclyTraded(k1.entity)
        ? "Of the loss from this publicly traded partnership that earlier years held back, how much is qualified (section 199A)? The loss tracking worksheet of last year's Form 8995 shows it. A loss from before 2018 counts as 0."
        : "Of the loss that last year's Form 8582 or Form 6198 held back, how much is qualified business income (QBI)? The loss tracking worksheet of last year's Form 8995 shows it. A loss from before 2018 counts as 0.",
    { always: true },
  ),
  interestLimit(
    "section743bPositiveDepreciation",
    (k1) => hasDetail(k1, "section_743b_positive"),
    "Box 11 code F is an adjustment for what you paid for your interest. How much of it is depreciation, amortization or depletion? The partnership's statement says. 0 if none.",
  ),
  interestLimit(
    "section743bNegativeDepreciation",
    (k1) => hasDetail(k1, "section_743b_negative"),
    "Box 13 code V is an adjustment for what you paid for your interest. How much of it is depreciation, amortization or depletion? The partnership's statement says. 0 if none.",
  ),
  interestLimit(
    "dispositionGainInAti",
    (k1) => isPartner(k1) && k1.holding.disposedOfEntirely === true,
    "You sold your interest, and Form 8990 needs the part of the gain that belongs to the partnership's business (adjusted taxable income). What amount does the partnership's statement give?",
  ),
  ofHolding(
    ["section163j.negativeExpenseCarriedIn"],
    (k1) =>
      isPartner(k1) &&
      has(k1, "excess_business_interest_expense") &&
      k1.holding.section163j?.negativeExpenseCarriedIn === undefined,
    "Did last year's Form 8990 come with a statement of this partnership's business interest that your basis held back (negative section 163(j) expense)? How much? 0 if there was none.",
    { always: true },
  ),
  interestLimit(
    "trustIncomeForInterest",
    isTrust,
    "Did the trust or estate need part of the income that it paid you to deduct its own business interest? How much, by its statement? 0 if the statement says nothing.",
  ),
];
