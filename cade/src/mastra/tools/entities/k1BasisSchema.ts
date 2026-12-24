import {
  INHERITED,
  type ShareholderLoan,
  type StockBasisAdjustments,
  type StockBasisAnswers,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { amountsOf } from "../core/amounts";

/*
 * The inputs of record-k1-holding that are facts of their own: the Form 7203
 * answers (stock_basis.<K-1 key>), the amounts at risk (at_risk.<K-1 key>) and the
 * sale of the interest (Form 8949 rows, k1InterestSales.ts).
 */

const amount = z.number().nonnegative();

const loan: { [K in keyof ShareholderLoan]-?: z.ZodType<ShareholderLoan[K]> } = {
  kind: z
    .enum(["formal_note", "open_account"])
    .describe("formal_note: a written note; open_account: advances with no written note"),
  balanceAtStart: amount.describe(
    "What the corporation owed at the start of the year; 0 for a loan made this year",
  ),
  newLoans: amount.optional().describe("Lent this year; leave it out when nothing"),
  principalRepaid: amount
    .optional()
    .describe("Paid back this year, interest left out; leave it out when nothing"),
  debtBasisAtStart: amount.describe(
    "Last year's Form 7203 line 31; what was owed at the start of the year when no loss was ever taken against the loan; 0 for a loan made this year",
  ),
};

const adjustments: { [K in keyof StockBasisAdjustments]-?: z.ZodType<StockBasisAdjustments[K]> } = {
  excessDepletion: amount.optional().describe("Line 3j: depletion above the property's basis"),
  cfcInclusions: amount
    .optional()
    .describe("Line 3i: income of a controlled foreign corporation, from Schedule K-3"),
  creditRecapture: amount.optional().describe("Line 3l: the increase from a credit taken back"),
  otherIncreases: amount.optional().describe("Line 3m: other items that increase stock basis"),
  oilAndGasDepletion: amount.optional().describe("Line 8b: oil and gas depletion claimed"),
  businessCreditReduction: amount.optional().describe("Line 8c: the reduction for credits"),
  otherDecreases: amount.optional().describe("Line 13: other items that decrease stock basis"),
};

/* The K-1's own STMT amounts go on the K-1 (ingest-schedule-k1), so statementAmounts is not here. */
export type StockBasisInput = Omit<StockBasisAnswers, "statementAmounts">;
const stockBasis: { [K in keyof StockBasisInput]-?: z.ZodType<StockBasisInput[K]> } = {
  stockAcquiredDescription: z
    .string()
    .optional()
    .describe("With stockAcquiredAs other: how the stock was acquired, in a few words"),
  section1367Election: z
    .boolean()
    .optional()
    .describe(
      "A Regulations section 1.1367-1(g) election is in effect. Only when the user says so",
    ),
  carriedNondeductibleExpenses: amount
    .optional()
    .describe("Only with that election: last year's nondeductible expenses above the basis"),
  adjustments: z
    .object(adjustments)
    .optional()
    .describe("Form 7203 lines that no K-1 box gives, positive amounts; 0 when none"),
  loans: z
    .array(z.object(loan))
    .optional()
    .describe("Every loan to the corporation, one entry each"),
};

export const stockBasisInput = z.object(stockBasis);

const MONTH_DAY_YEAR = /^\d{1,2}\/\d{1,2}\/\d{4}$/;
const DATE_ERROR = "a date is MM/DD/YYYY";

/* One purchase of the interest and its part of the sale: one Form 8949 row. */
export const interestSale = z.object({
  dateAcquired: z
    .string()
    .regex(new RegExp(`${MONTH_DAY_YEAR.source}|^${INHERITED}$`), DATE_ERROR)
    .describe("The day the owner got it, MM/DD/YYYY, or INHERITED"),
  dateSold: z.string().regex(MONTH_DAY_YEAR, DATE_ERROR).describe("MM/DD/YYYY"),
  proceeds: amountsOf(amount).describe(
    "What the owner was paid for it; for a partnership with the share of its debts the owner is free of, the two amounts in a list",
  ),
  costBasis: amountsOf(amount).describe(
    "The owner's basis in it on the day of the sale; for a partnership with the same share of the debts in it as the price, the two amounts in a list when the user's number leaves the debts out",
  ),
  shares: amount.optional().describe("S corporation: the number of shares, when known"),
});
export type InterestSale = z.infer<typeof interestSale>;

/* A sale of the interest that a Form 1099-B reported: the broker's row, and the basis it cannot know. */
export const brokerSale = z.object({
  saleKey: z
    .string()
    .describe(
      "The fact key of the recorded sale (account.<account>.trades.<trade>). Ingest the Form 1099-B first and copy the key; never make one up",
    ),
  taxBasis: amount.describe(
    "The owner's tax basis in what this sale sold, on the day of the sale: a partnership's sales schedule gives it, after the adjustments of all the years. Not the 1099-B's basis, which is what the interest cost, unless the user or the schedule says that they are the same. Without the share of the partnership's debts, because the broker's price leaves it out",
  ),
});
export type BrokerSale = z.infer<typeof brokerSale>;

/* Form 6198 Part II, the simplified computation. */
export const atRiskInput = z.object({
  adjustedBasisAtStart: amount.describe("The basis in the business at the start of the year"),
  increases: amountsOf(amount).describe(
    "Put in this year, with loans for it that the owner must pay back; 0 if none",
  ),
  decreases: amountsOf(amount).describe(
    "Taken out this year, and the part of the starting basis that the owner is not liable for; 0 if none",
  ),
});
export type AtRiskInput = z.infer<typeof atRiskInput>;
