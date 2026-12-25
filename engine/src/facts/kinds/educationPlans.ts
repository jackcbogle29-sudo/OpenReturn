import { z } from "zod";

export const makeForm1099QFactKey = (payer: string) => `payer.${payer}.1099q`;
export const isForm1099QFactKey = (key: string) => /^payer\.[^.]+\.1099q$/.test(key);
export const qtpStudentPrefix = "education.qtp_student.";
export const qtpStudentKey = (student: string) => qtpStudentPrefix + student;

const dollars = z.number().nonnegative();
const name = z.string().trim().min(1);

/* The printed document, separate from who the beneficiary is and how the money was used. */
export const form1099Q = z.object({
  payerName: name,
  payerTin: z.string().optional(),
  accountNumber: z.string().optional(),
  recipient: z
    .object({ firstName: name, lastName: name, ssn: z.string().optional() })
    .describe("The printed recipient, with the TIN exactly as shown."),
  box1: dollars.describe("Gross distribution"),
  box2: z.number().optional().describe("Earnings. Omit only if blank."),
  box3: dollars.optional().describe("Basis"),
  box4a: z.boolean().optional().describe("Trustee-to-trustee transfer"),
  box4b: z.boolean().optional().describe("QTP to Roth IRA transfer"),
  box5: z
    .enum(["state", "private", "coverdell", "able"])
    .describe(
      "5a private QTP, 5b state QTP, 5c Coverdell ESA. Use able only for Form 1099-QA to flag a separate review.",
    ),
  box7: z
    .number()
    .int()
    .min(1)
    .max(6)
    .optional()
    .describe("Optional distribution code, if printed."),
  box6: z.boolean().describe("True if the recipient is NOT the designated beneficiary."),
});

/* recordDocument preserves this reference on a second read and replaces it on a correction. */
export const saved1099Q = form1099Q.extend({ record: name });
export type Form1099QFactValue = z.infer<typeof saved1099Q>;

export const qtpRecipient = z.object({
  key: name,
  recipient: z
    .enum(["taxpayer", "spouse", "other"])
    .describe("Whose return reports the money. Other includes a dependent child."),
});

/* Amounts actually paid in 2025, net of refunds. Omit optional amounts only when confirmed absent. */
export const qtpExpenses = z.object({
  tuitionAndFees: dollars,
  roomAndBoard: dollars.describe(
    "Eligible room and board within the school limit for a student at least half time.",
  ),
  supplies: dollars
    .optional()
    .describe("Required books, supplies, equipment and eligible computer or special needs costs."),
  apprenticeship: dollars.optional().describe("Required costs of a registered apprenticeship."),
  k12Tuition: dollars.optional(),
  loan: dollars
    .optional()
    .describe("Plan payments on the beneficiary's own qualified education loan."),
  priorLoan: dollars
    .optional()
    .describe(
      "Amount already counted toward this borrower's lifetime limit, including other plans.",
    ),
  loanInterestOverlap: z
    .boolean()
    .optional()
    .describe(
      "Does a Form 1098-E deduction here include interest covered by tax-free plan earnings?",
    ),
  noCreditHere: z
    .boolean()
    .optional()
    .describe("Confirm this beneficiary is a different student from those claiming a credit here."),
  taxFreeAssistance: dollars,
  scholarshipWithdrawal: dollars
    .optional()
    .describe(
      "Distribution made because of tax-free scholarships or other section 25A(g)(2) assistance. Zero if none.",
    ),
  otherCreditExpenses: dollars.describe(
    "Expenses used for this student on ANOTHER return's education credit, zero if none.",
  ),
  special: z.enum([
    "none",
    "beneficiary_change",
    "refund_recontributed",
    "death_or_disability",
    "new_2025_expenses",
    "rollover",
    "other",
  ]),
});
// A special case can be identified before all costs are known.
export const qtpAnswers = qtpExpenses.partial().required({ special: true });
export const savedQtpStudent = qtpAnswers.extend({
  forms: z.array(qtpRecipient.extend({ record: name })).min(1),
});
export type QtpStudent = z.infer<typeof savedQtpStudent> & z.infer<typeof qtpExpenses>;
