import {
  K1_NET_INCOME_SOURCES,
  K1_SOLD_ACTIVITIES,
  type K1CarriedBasisLosses,
  type K1CarriedLosses,
  type K1CarriedPassiveLosses,
  type K1HoldingFactValue,
  type K1Section163jAnswers,
  type PaidByEntity,
  type PartnerLiabilities,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { amountsOf, type Amounts } from "../core/amounts";
import { atRiskInput, brokerSale, interestSale, stockBasisInput } from "./k1BasisSchema";

/*
 * The input schema of record-k1-holding: the owner's answers about one K-1.
 * The holding (k1.holding.<entityId>) takes the fields here; k1BasisSchema.ts has
 * the ones that are facts of their own. Each object is typed against the engine's
 * fact, so a field the fact adds or drops fails to compile here.
 */

const amount = z.number().nonnegative();

/* A missing, extra or mistyped item (against the engine's type) fails to compile. */
const basisLosses: { [K in keyof K1CarriedBasisLosses]-?: z.ZodType<K1CarriedBasisLosses[K]> } = {
  ordinaryBusinessLoss: amount.optional().describe("Line 35"),
  netRentalRealEstateLoss: amount.optional().describe("Line 36"),
  otherNetRentalLoss: amount.optional().describe("Line 37"),
  netShortTermCapitalLoss: amount.optional().describe("Line 38, the short-term part"),
  netLongTermCapitalLoss: amount.optional().describe("Line 38, the long-term part"),
  netSection1231Loss: amount.optional().describe("Line 39"),
  otherLoss: amount.optional().describe("Line 40"),
  section179Deduction: amount.optional().describe("Line 41"),
  cashCharitableContributions: amount
    .optional()
    .describe("Line 42: cash gifts to 60% organizations (box 12 code A)"),
  otherCharitableContributions: amount.optional().describe("Line 42: every other gift"),
  investmentInterestExpense: amount.optional().describe("Line 43"),
  section59eExpenditures: amount.optional().describe("Line 44"),
  otherDeductions: amount.optional().describe("Line 45"),
  foreignTaxes: amount.optional().describe("Line 46"),
};

const passiveLosses: {
  [K in keyof K1CarriedPassiveLosses]-?: z.ZodType<K1CarriedPassiveLosses[K]>;
} = {
  ordinaryBusinessLoss: amount.optional().describe("The business (box 1)"),
  netRentalRealEstateLoss: amount.optional().describe("The rental real estate (box 2)"),
  otherNetRentalLoss: amount.optional().describe("The other rental (box 3)"),
};

const carriedLosses: { [K in keyof K1CarriedLosses]-?: z.ZodType<K1CarriedLosses[K]> } = {
  basis: z
    .object(basisLosses)
    .optional()
    .describe(
      "Losses the basis limit held back, by item, positive amounts: an S corporation's last year's Form 7203 Part III column (e), a partnership's last year's basis worksheet line 15 column E",
    ),
  atRisk: z
    .object(basisLosses)
    .optional()
    .describe(
      "Losses the at-risk limit held back (last year's Form 6198), by item, positive amounts: a box 1 loss is ordinaryBusinessLoss",
    ),
  passive: amount.optional().describe("Prior-year unallowed passive loss (last year's Form 8582)"),
  passiveByItem: z
    .object(passiveLosses)
    .optional()
    .describe(
      "The same passive loss split by activity, positive amounts that add up to passive. Only for a K-1 with more than one of business income (box 1), rental real estate income (box 2) and other rental income (box 3): last year's Form 8582 has a row for each",
    ),
};

const section163j: { [K in keyof K1Section163jAnswers]-?: z.ZodType<K1Section163jAnswers[K]> } = {
  section743bPositiveDepreciation: amount
    .optional()
    .describe(
      "Of the section 743(b) positive adjustments (box 11 code F), the part that is a change in depreciation, amortization or depletion, from the partnership's statement; 0 when none",
    ),
  section743bNegativeDepreciation: amount
    .optional()
    .describe(
      "Of the section 743(b) negative adjustments (box 13 code V), the part that is depreciation, amortization or depletion, from the partnership's statement; 0 when none",
    ),
  dispositionGainInAti: z
    .number()
    .optional()
    .describe(
      "Sale of the whole partnership interest: the part of the gain that counts in adjusted taxable income for Form 8990, from the partnership's statement, signed: a loss is negative",
    ),
  trustIncomeForInterest: amount
    .optional()
    .describe(
      "Trust or estate K-1: the income the trust or estate needed to deduct its own business interest expense, from its statement; 0 when none",
    ),
  negativeExpenseCarriedIn: amount
    .optional()
    .describe(
      "Partnership: excess business interest expense of earlier years still held back by the basis limit at the start of the year (negative section 163(j) expense), from last year's Form 8990 statement",
    ),
};

const section163jDescription =
  "Form 8990 answers that no K-1 box prints. Ask only when the engine asks for this holding on Form 8990";

const liabilities: { [K in keyof PartnerLiabilities]-?: z.ZodType<PartnerLiabilities[K]> } = {
  nonrecourse: amount.optional(),
  qualifiedNonrecourseFinancing: amount.optional(),
  recourse: amount.optional(),
};

/* Schedule S (California) needs the kind of tax for these (engine schedule-s/lines.ts asksTaxKind). */
const KIND_STATES = ["DC", "NH", "TN"];
const otherStateTax: z.ZodType<PaidByEntity> = z
  .object({
    state: z.string().length(2).toUpperCase().describe("The state's two letters"),
    taxPaid: amount.describe("The owner's share of the income tax paid to it for 2025"),
    incomeTaxed: z.number().describe("The owner's share of the income that the state taxed"),
    californiaIncome: z
      .number()
      .optional()
      .describe("What California counts of that same income; leave out when it is the same amount"),
    groupNonresidentReturn: z
      .boolean()
      .optional()
      .describe("True when the entity filed one return there for its owners together"),
    taxKind: z
      .enum(["income", "unincorporated_business", "business_profits", "excise", "other"])
      .optional()
      .describe("Only for DC, NH and TN, and needed there: the tax that was paid"),
  })
  .refine(({ state, taxKind }) => taxKind !== undefined || !KIND_STATES.includes(state), {
    message: "taxKind is needed for DC, NH and TN: ask which tax the entity paid there.",
  });

/* The holding fields that can be several printed amounts: the tool adds them, not the model. */
export const ADDED_FIELDS = [
  "partnershipBasisAtStart",
  "capitalContributions",
  "californiaScheduleEAdjustment",
  "californiaCapitalGain",
  "californiaSection1231Gain",
] as const satisfies ReadonlyArray<keyof K1HoldingFactValue>;
type AddedField = (typeof ADDED_FIELDS)[number];

/* The tool looks up the printed rows itself for both linked and unrelated sales. */
export type HoldingAnswers = Omit<
  K1HoldingFactValue,
  AddedField | "dispositionSaleKeys" | "unrelatedSaleDetails"
> & {
  [K in AddedField]?: Amounts;
};

const answers: { [K in keyof HoldingAnswers]-?: z.ZodType<HoldingAnswers[K]> } = {
  owner: z
    .enum(["taxpayer", "spouse"])
    .optional()
    .describe("On a joint return, whose K-1 it is: the person Part II names"),
  materiallyParticipated: z
    .boolean()
    .optional()
    .describe("The owner materially participated in the entity's business (the seven tests)"),
  activelyParticipated: z
    .boolean()
    .optional()
    .describe("The owner actively participated in the entity's rental real estate"),
  activelyParticipatedWhenLossArose: z
    .boolean()
    .optional()
    .describe(
      "Rental real estate with active participation and a passive loss carried from an earlier year: the owner also actively participated in the year that loss arose",
    ),
  realEstateProfessional: z
    .boolean()
    .optional()
    .describe("A real estate professional who materially participated in the entity's rentals"),
  interestAcquiredBefore1990: z
    .boolean()
    .optional()
    .describe(
      "K-1 with a passive low-income housing credit: the owner acquired the interest in the entity before 1990",
    ),
  tradesFinancialInstruments: z
    .boolean()
    .optional()
    .describe(
      "True only when the entity's business is trading stocks, securities, options or commodities (a trading partnership or fund); its income stays in net investment income (Form 8960)",
    ),
  receivedForServices: z
    .boolean()
    .optional()
    .describe(
      "Partnership K-1 with box 20 code AM (section 1061): the owner, or a related person, got the interest for work in an investment business, such as a fund manager's share of the profits (a carried interest). False when they only put money in",
    ),
  businessCapitalGain: z
    .number()
    .optional()
    .describe(
      "Partnership or S corporation K-1 with a capital gain or loss (Form 1065 boxes 8 and 9a, Form 1120-S boxes 7 and 8a), for an owner who materially participates: the part from property of the business itself, such as goodwill, and not from investments; a loss is negative, 0 for none",
    ),
  netIncomeSource: z
    .enum(K1_NET_INCOME_SOURCES)
    .optional()
    .describe(
      "Partnership or S corporation with passive net income (not a publicly traded partnership): where the income comes from. rental_to_nonpassive_activity: it rents property to a business the owner materially participates in; nondepreciable_rental: less than 30% of the rented property's unadjusted basis is depreciable (mostly land); development_rental: property rented incidental to a development activity and sold at a gain within 12 months of the first rental; significant_participation: a business the owner worked in for more than 100 hours without materially participating; equity_financed_lending: a passive equity-financed lending activity; none: none of these",
    ),
  stockBasisAtStart: amount
    .optional()
    .describe(
      "S corporation: stock basis at the start of the year (last year's Form 7203 line 15)",
    ),
  capitalContributions: amountsOf(amount)
    .optional()
    .describe(
      "Put in this year, or paid for more of the interest: an S corporation (Form 7203 line 2) or a partnership; 0 if nothing",
    ),
  loanBalanceAtStart: amount
    .optional()
    .describe("S corporation: the owner's loans to it at the start of the year; 0 if none"),
  newLoans: amount.optional().describe("S corporation: new loans to it this year; 0 if none"),
  debtBasisAtStart: amount
    .optional()
    .describe(
      "S corporation: debt basis of the loans at the start of the year (Form 7203 line 21)",
    ),
  stockAcquiredAs: z
    .enum(["original_shareholder", "purchased", "inherited", "gift", "other"])
    .optional()
    .describe("S corporation: how the stock was acquired (Form 7203 item D)"),
  partnershipBasisAtStart: amountsOf(amount)
    .optional()
    .describe(
      "Partnership: adjusted basis of the interest at the start of the year, with the owner's share of the partnership's debts that day in it (item K1, Beginning). When the user's paper leaves the debts out, both amounts in a list",
    ),
  foreignLiabilitiesAtStart: z
    .object(liabilities)
    .optional()
    .describe(
      "Schedule K-1 (Form 8865) only: the partner's share of the partnership's liabilities at the start of the year, which that K-1 does not print; an empty object when there is none",
    ),
  foreignLiabilitiesAtEnd: z
    .object(liabilities)
    .optional()
    .describe(
      "Schedule K-1 (Form 8865) only: the partner's share of the partnership's liabilities at the end of the year; an empty object when there is none",
    ),
  allInvestmentAtRisk: z
    .boolean()
    .optional()
    .describe("All of the owner's investment in the activity is at risk"),
  carriedLosses: z
    .object(carriedLosses)
    .optional()
    .describe("Losses held back in earlier years, by limit; pass every carried amount each time"),
  carriedQualifiedBusinessLoss: amount
    .optional()
    .describe(
      "The qualified (QBI) part of the carried ordinary loss: the QBI Loss Tracking Worksheet; losses from before 2018 are not qualified",
    ),
  carriedLossYears: z
    .array(
      z.object({
        year: z.number().int().describe("The year the loss arose"),
        loss: amount.describe("That year's loss still carried"),
        qualified: amount.describe("Its qualified (QBI) part; 0 for a year before 2018"),
      }),
    )
    .optional()
    .describe(
      "The carried ordinary loss by year, from the QBI Loss Tracking Worksheet. Ask only when the engine asks: part of the carried loss is allowed and part of it is qualified",
    ),
  carriedPassiveQualifiedBusinessLoss: amount
    .optional()
    .describe(
      "The qualified (QBI) part of carried passive or at-risk losses allowed this year (0 if pre-2018 or non-qualified): Form 8995 line 3 / Form 8995-A Schedule C line 2",
    ),
  disposedOfEntirely: z
    .boolean()
    .optional()
    .describe("The owner sold or gave up the entire interest this year, or the trust ended"),
  disposedToSpouse: z
    .boolean()
    .optional()
    .describe(
      "S corporation: all of the stock went to a spouse, or to a former spouse because of a divorce. Ask only when the owner gave up all of the stock this year",
    ),
  partialDisposal: z
    .object({
      date: z.string().describe("The day the shares were sold, redeemed or given away, YYYY-MM-DD"),
      basisAtStart: amount.describe("The basis of those shares at the start of the year"),
      distributions: amount.describe(
        "Distributions the corporation paid on those shares before that day; 0 if none",
      ),
    })
    .optional()
    .describe(
      "S corporation: the owner sold, redeemed or gave away part of the stock this year (the K-1 shows fewer shares at the end of the year)",
    ),
  gainOnDisposition: z
    .number()
    .optional()
    .describe(
      "Pass 0 when the owner gave up the entire interest, or a part of the stock, with no gain or loss. For a sale leave it out: the tool figures it from interestSales or brokerSales",
    ),
  soldActivity: z
    .enum(K1_SOLD_ACTIVITIES)
    .optional()
    .describe(
      "The interest was sold at a gain and the K-1 has nothing in its business and rental boxes: what the entity did. Only when openQuestions asks",
    ),
  priceLeavesOutDebts: z
    .boolean()
    .optional()
    .describe(
      "interestSales of a partnership interest: true when neither the price nor the basis in it has the owner's share of the partnership's debts, because the user gave only the money, or no debts were left on the day of the sale. Only when openQuestions asks",
    ),
  unrelatedSaleKeys: z
    .array(z.string())
    .optional()
    .describe(
      "Fact keys of recorded Form 1099-B sales that are not a sale of this interest, after the user said so. Only when openQuestions asks about them; they add to the ones given earlier",
    ),
  paidOverTime: z
    .boolean()
    .optional()
    .describe(
      "The interest was sold, and part of the price is paid after 2025: a note, installments or an earn-out. False when all of it was paid in 2025, or when the owner chooses to report the whole gain for 2025",
    ),
  californiaCapitalGain: amountsOf(z.number())
    .optional()
    .describe(
      "California return: column (d) of the capital gain lines of the entity's California Schedule K-1 (100S, 541, 565 or 568), and California's amount of a capital gain that is in another box of the federal K-1, such as box 11 code ZZ; one amount for each, signed: a loss is negative. Only when the federal K-1 has a capital gain or loss",
    ),
  californiaSection1231Gain: amountsOf(z.number())
    .optional()
    .describe(
      "California return: column (d) of the section 1231 lines of the entity's California Schedule K-1, lines 10a and 10b (565 or 568) or line 9 (100S), one amount for each line, signed: a loss is negative. Only when the federal K-1 has a section 1231 amount (Form 1065 box 10, Form 1120-S box 9)",
    ),
  californiaCapitalLossCarryover: amount
    .optional()
    .describe(
      "California return, an ended trust or estate: column (d) of line 11b, the capital loss carryover, of its California Schedule K-1 (541), short and long term together, a positive amount; 0 when none. Only when the federal K-1 has box 11 code C or D",
    ),
  californiaScheduleEAdjustment: amountsOf(z.number())
    .optional()
    .describe(
      "California return: column (c) of the California Schedule K-1, one amount for each line whose item goes on federal Schedule E (ordinary business income, rental income, royalties, guaranteed payments, section 179), signed as printed: negative when California's amount is less income; 0 when none",
    ),
  californiaInterestAdjustment: z
    .number()
    .optional()
    .describe(
      "California return: column (c) of the interest line of the California Schedule K-1 (565 and 568 line 5, 100S line 4, 541 line 1), signed: negative when California taxes less, such as interest on U.S. Treasury obligations; 0 when none. Not the tax-exempt interest",
    ),
  californiaTaxExemptInterestAdjustment: amount
    .optional()
    .describe(
      "California return: the part of the K-1's tax-exempt interest that California taxes, such as interest on bonds of another state or its cities, a positive amount whatever sign the California Schedule K-1 prints; 0 only when the K-1 or the fund says that California taxes none of it",
    ),
  californiaDividendAdjustment: z
    .number()
    .optional()
    .describe(
      "California return: column (c) of the dividend line of the California Schedule K-1 (565 and 568 line 6, 100S line 5, 541 line 2), signed: negative when California taxes less; 0 when none",
    ),
  otherStateTaxes: z
    .array(otherStateTax)
    .optional()
    .describe(
      "California return: the income tax that the entity paid to other states for the owner, as the K-1 or its statement shows it, one entry for each state; an empty list when it shows none. Pass every state each time. Not a city's or a county's tax, not a withholding that the owner gets back on their own return there",
    ),
  section163j: z.object(section163j).optional().describe(section163jDescription),
};

export const recordK1HoldingInput = z.object({
  year: z.number().int(),
  entityId: z.string().describe("The entityId ingest-schedule-k1 returned for this K-1"),
  ...answers,
  interestSales: z
    .array(interestSale)
    .optional()
    .describe(
      "The owner sold the interest, with disposedOfEntirely true, or a part of the stock, with partialDisposal, and no Form 1099-B reported it (when one reported another part of it, with brokerSales in the same call): one entry for each purchase, every entry again in a correction, an empty list to take them all back. The tool puts them on Form 8949 and figures the gain",
    ),
  brokerSales: z
    .array(brokerSale)
    .optional()
    .describe(
      "Every Form 1099-B row of this sale with the owner's tax basis. When first linking a broker sale to an earlier interestSales, check that it covers the whole sale. Include interestSales for any separate part sold privately. Once both parts are on file, correcting one keeps the other. An empty list withdraws that part",
    ),
  stockBasis: stockBasisInput
    .optional()
    .describe("S corporation: the Form 7203 answers that openQuestions asks for"),
  atRisk: atRiskInput
    .optional()
    .describe("Only when allInvestmentAtRisk is false: the amounts for Form 6198"),
  notOnReturn: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Alone, and only after the user confirmed it: why this K-1 does not belong on this return, in the user's words. It is their IRA's, somebody else's, the spouse's on a separate return, or one K-1 recorded twice. The K-1 comes off the return with every answer about it. A corrected K-1 is not this: ingest-schedule-k1 takes it with corrects",
    ),
  sourceNote: z.string().default("K-1 holding answers stated by the user"),
});
export type RecordK1HoldingInput = z.infer<typeof recordK1HoldingInput>;
