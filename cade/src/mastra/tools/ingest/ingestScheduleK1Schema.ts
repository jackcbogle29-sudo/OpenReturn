import {
  K1_BOX_KINDS,
  type ForeignPartnershipK1FactValue,
  type K1Box,
  type K1FactValue,
  type K1ForeignIncomeStatement,
  type K1ScheduleK3,
  type K3CountryIncome,
  type PartnerCapitalAccount,
  type PartnerLiabilities,
  type PartnerShares,
  type PartnershipK1FactValue,
  type SCorporationK1FactValue,
  type Section199AStatement,
  type TrustK1FactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { amountsOf, type Amounts } from "../core/amounts";
import { correctsField } from "./recordDocument";

/*
 * The input schema of ingest-schedule-k1: the parts of a Schedule K-1 as
 * printed. One schema serves the three forms. The fields every K-1 has sit at
 * the top; each form's own Part I and Part II items sit in one object named
 * for the form. Each object is typed against the engine's fact, so a field the
 * fact adds or drops fails to compile here.
 */

const amount = z.number().nonnegative();
const signed = z.number();
const percent = z.number().nonnegative();

/* The fields of one form's fact that the other two forms do not have. */
type OwnFields<T> = Exclude<keyof T, keyof K1FactValue>;
type PartShape<T> = {
  [K in OwnFields<T>]-?: z.ZodType<K extends "scheduleK3" ? ScheduleK3Input | undefined : T[K]>;
};

const kindDescription = `Only for a box that its statement explains, and copied from that statement, never worked out: Form 1065 box 11 codes A and ZZ, box 13 codes L and ZZ, box 20 codes AK and ZZ; Form 1120-S box 10 codes A and ZZ, box 12 codes L and ZZ, box 17 code ZZ; Form 1041 box 11 code B and box 14 code ZZ; the section 1231 gain (1065 box 10, 1120-S box 9) of a K-1 that also has two of business, rental real estate and other rental income, or none of the three; and the unrecaptured section 1250 gain (1065 box 9c, 1120-S box 8c) that a statement splits by source, one entry for each source. Leave it out while the statement is missing, and ask for the statement. The kinds:
- trading: gain, loss, income or expense of the entity's own business of trading securities or commodities, a mark-to-market (section 475) gain included. For box 20 only when the statement says that the amount is not in box 1 or box 11 already
- ordinary_portfolio: ordinary income from investments that is not interest, a dividend, a royalty or a capital gain
- short_term_gain, long_term_gain: a capital gain or loss
- section_1256: gain or loss from section 1256 contracts
- business, rental_real_estate, other_rental: part of the same activity as box 1, box 2 or box 3. For an unrecaptured section 1250 gain: from property that the entity itself sold
- investment_interest: interest on money borrowed to hold investments
- listed_itemized: an expense Schedule A line 16 lists, such as amortizable bond premium
- not_deductible: an investment expense with no deduction in 2025, such as management or advisory fees passed to an investor
- state_income_tax, real_estate_tax, personal_property_tax, home_mortgage_interest: Form 1041 box 11 code B only
- information: the statement says the amount is already in another box, or that it is not income or a deduction for this return
- other: the statement names something else. For an unrecaptured section 1250 gain: from an interest in another partnership, an estate, a trust, a mutual fund or a REIT`;

const box: { [K in keyof K1Box]-?: z.ZodType<K1Box[K]> } = {
  box: z.string().describe("The box as printed, without the word Box: '1', '4a', '8a', '17'"),
  code: z
    .string()
    .optional()
    .describe("The code where the box has codes: 'A', 'V', 'ZZ'. Leave it out for a box with none"),
  amount: signed
    .optional()
    .describe(
      "The amount, signed: a loss (printed in parentheses or with a minus) is negative. When the box prints STMT, the total that the attached statement gives. Leave it out only when no statement came",
    ),
  kind: z.enum(K1_BOX_KINDS).optional().describe(kindDescription),
  description: z
    .string()
    .optional()
    .describe("With kind only: the statement line's own words, such as 'Section 988 gain'"),
};

export const boxSchema = z.object(box);

/* A statement can print one QBI amount or its lines: the tool adds the lines (statementOf). */
export type Section199AInput = Omit<Section199AStatement, "qualifiedBusinessIncome"> & {
  qualifiedBusinessIncome?: Amounts;
};

const section199A: { [K in keyof Section199AInput]-?: z.ZodType<Section199AInput[K]> } = {
  businessName: z.string().optional().describe("The trade or business the statement names"),
  qualifiedBusinessIncome: amountsOf(signed)
    .optional()
    .describe(
      "QBI or qualified business loss, signed. A statement that lists its items one by one: the ordinary business, rental, royalty and other income or loss, each as printed, and the section 179 and other deductions, each as a negative amount, as a list. Leave out the section 1231 line (section1231Income), the W-2 wages, the UBIA, and what is not from this business",
    ),
  section1231Income: signed
    .optional()
    .describe(
      "The statement's section 1231 gain or loss line for this business, signed; 0 when the statement lists its items and has no such line. Never part of qualifiedBusinessIncome: Form 4797 decides what of it counts",
    ),
  w2Wages: amount.optional().describe("W-2 wages"),
  qualifiedPropertyUbia: amount.optional().describe("UBIA of qualified property"),
  specifiedService: z
    .boolean()
    .optional()
    .describe("The statement marks it a specified service trade or business (SSTB)"),
  section199ADividends: signed.optional().describe("Section 199A dividends (qualified REIT)"),
  qualifiedPtpIncome: signed.optional().describe("Qualified PTP income (a partnership only)"),
};

const countryIncome: { [K in keyof K3CountryIncome]-?: z.ZodType<K3CountryIncome[K]> } = {
  country: z
    .string()
    .describe(
      "The country's name in English (the schedule prints a two-letter code), or RIC for income that came through a mutual fund",
    ),
  interest: amount.optional().describe("Part II Section 1 line 6"),
  ordinaryDividends: amount
    .optional()
    .describe("Part II Section 1 line 7, which leaves out the qualified dividends"),
  qualifiedDividends: amount.optional().describe("Part II Section 1 line 8"),
  foreignTax: amount
    .optional()
    .describe(
      "The direct foreign taxes of this country and column, in U.S. dollars: Part III Section 4 line 1 (Form 1120-S: Section 3 line 1)",
    ),
};

/* The deductions and the interest of Schedule K-3 are several lines each: the tool adds them (k3Of). */
export type ScheduleK3Input = Omit<K1ScheduleK3, "relatedDeductions" | "interestExpense"> & {
  relatedDeductions?: Amounts;
  interestExpense?: Amounts;
};

const scheduleK3: { [K in keyof ScheduleK3Input]-?: z.ZodType<ScheduleK3Input[K]> } = {
  foreignIncome: z
    .array(z.object(countryIncome))
    .describe(
      "One row for each country with an amount in column (c), passive category income. For a limited partner with less than 10%, also one row for each country with an amount in column (b), (d) or (e). An empty list when there is no foreign income and no foreign tax",
    ),
  relatedDeductions: amountsOf(amount)
    .optional()
    .describe(
      "Part II Section 2, the same columns: every amount on lines 25 to 38 and 44 to 50, as a list. Leave it out when there are none",
    ),
  interestExpense: amountsOf(amount)
    .optional()
    .describe(
      "Part II Section 2 lines 39 to 43, columns (a) to (f): every amount, as a list. Leave it out when there is none",
    ),
  totalGrossIncome: amount
    .optional()
    .describe(
      "Part II Section 1 line 24, column (g): the total gross income, U.S. and foreign. Copy it whenever the schedule has Part II; leave it out only when it does not",
    ),
  otherParts: z
    .boolean()
    .describe(
      "True when the schedule has an amount the fields above do not hold: foreign income on a Part II Section 1 line other than 6, 7 and 8; a loss, or an expense other than interest in column (f), in Section 2; an amount in column (b), (d) or (e) when the owner is not a limited partner with less than 10%; an amount in column (f) when the owner lives and works abroad; foreign oil and gas taxes, a splitter arrangement, high-taxed income or a partner loan in Part I; a reduction of taxes or a foreign tax redetermination in Part III; a distribution from a foreign corporation; a controlled foreign corporation inclusion (section 951(a) or 951A); a passive foreign investment company (PFIC). Otherwise false: the parts for corporations and foreign partners (section 250, section 960, base erosion, a foreign partner's income) do not count",
    ),
  comparedWithK1: z
    .boolean()
    .optional()
    .describe(
      "True only after the tool said that the schedule shows more foreign interest, dividends or tax than the K-1, and both papers were read again and the amounts are right",
    ),
};

const scheduleK3Part = z
  .object(scheduleK3)
  .optional()
  .describe(
    "What the attached Schedule K-3 says for the foreign tax credit. Read the schedule, or ask the user for it; leave this out until somebody has read it. A schedule with nothing for this owner is an empty foreignIncome with otherParts false",
  );

const sCorporation: PartShape<SCorporationK1FactValue> = {
  allocationPercent: percent
    .optional()
    .describe("Part II item G: the current year allocation percentage, 100 for 100%"),
  sharesAtStart: amount.optional().describe("Part II item H: shares at the beginning of the year"),
  sharesAtEnd: amount.optional().describe("Part II item H: shares at the end of the year"),
  loansAtStart: amount
    .optional()
    .describe("Part II item I: loans from the shareholder, beginning of the year"),
  loansAtEnd: amount.optional().describe("Part II item I: loans from the shareholder, end of year"),
  scheduleK3Attached: z.boolean().optional().describe("Box 14: Schedule K-3 is attached"),
  scheduleK3: scheduleK3Part,
  moreThanOneAtRiskActivity: z
    .boolean()
    .optional()
    .describe("Box 18: more than one activity for at-risk purposes"),
  moreThanOnePassiveActivity: z
    .boolean()
    .optional()
    .describe("Box 19: more than one activity for passive activity purposes"),
};

const liabilities: { [K in keyof PartnerLiabilities]-?: z.ZodType<PartnerLiabilities[K]> } = {
  nonrecourse: amount.optional(),
  qualifiedNonrecourseFinancing: amount.optional(),
  recourse: amount.optional(),
};

const capitalAccount: {
  [K in keyof PartnerCapitalAccount]-?: z.ZodType<PartnerCapitalAccount[K]>;
} = {
  beginning: signed.optional().describe("Beginning capital account"),
  contributed: amount.optional().describe("Capital contributed during the year"),
  currentYearNetIncome: signed.optional().describe("Current year net income (loss), signed"),
  otherIncreaseOrDecrease: signed.optional().describe("Other increase (decrease), signed"),
  withdrawalsAndDistributions: amount.optional().describe("Withdrawals and distributions"),
  ending: signed.optional().describe("Ending capital account"),
};

const partnership: PartShape<PartnershipK1FactValue> = {
  publiclyTraded: z
    .boolean()
    .optional()
    .describe("Part I item D: checked, a publicly traded partnership (PTP)"),
  foreignPartnership: z.boolean().optional().describe("The partnership is a foreign partnership"),
  partnerType: z
    .enum(["general", "limited"])
    .optional()
    .describe(
      "Part II item G: general partner or LLC member-manager (general), or limited partner or other LLC member (limited)",
    ),
  profitPercent: percent.optional().describe("Item J: profit share at the end of the year, %"),
  lossPercent: percent.optional().describe("Item J: loss share at the end of the year, %"),
  capitalPercent: percent.optional().describe("Item J: capital share at the end of the year, %"),
  decreasedBySale: z.boolean().optional().describe("Item J: checked, decrease due to sale"),
  decreasedByExchange: z
    .boolean()
    .optional()
    .describe("Item J: checked, decrease due to exchange of partnership interest"),
  liabilitiesAtStart: z
    .object(liabilities)
    .optional()
    .describe("Item K1: the partner's share of liabilities, the Beginning column"),
  liabilitiesAtEnd: z
    .object(liabilities)
    .optional()
    .describe("Item K1: the partner's share of liabilities, the Ending column"),
  liabilitiesGuaranteed: z
    .boolean()
    .optional()
    .describe("Item K3: checked, liabilities subject to guarantees or other payment obligations"),
  capitalAccount: z.object(capitalAccount).optional().describe("Item L: the capital account"),
  contributedBuiltInGainProperty: z
    .boolean()
    .optional()
    .describe("Item M: Yes, the partner contributed property with a built-in gain or loss"),
  section704cAtStart: signed.optional().describe("Item N: section 704(c) gain (loss), beginning"),
  section704cAtEnd: signed.optional().describe("Item N: section 704(c) gain (loss), ending"),
  scheduleK3Attached: z.boolean().optional().describe("Box 16: Schedule K-3 is attached"),
  scheduleK3: scheduleK3Part,
  moreThanOneAtRiskActivity: z
    .boolean()
    .optional()
    .describe("Box 22: more than one activity for at-risk purposes"),
  moreThanOnePassiveActivity: z
    .boolean()
    .optional()
    .describe("Box 23: more than one activity for passive activity purposes"),
};

const shares: { [K in keyof PartnerShares]-?: z.ZodType<PartnerShares[K]> } = {
  profit: percent.optional(),
  loss: percent.optional(),
  capital: percent.optional(),
  deductions: percent.optional(),
};

/* Schedule K-1 (Form 8865): its own Part I and Part II items. */
const foreignPartnership: PartShape<ForeignPartnershipK1FactValue> = {
  referenceId: z.string().optional().describe("Part I item A2: the reference ID number"),
  sharesAtStart: z
    .object(shares)
    .optional()
    .describe("Item E: the profit, loss, capital and deductions shares, Beginning column, %"),
  profitPercent: percent.optional().describe("Item E: profit share, Ending column, %"),
  lossPercent: percent.optional().describe("Item E: loss share, Ending column, %"),
  capitalPercent: percent.optional().describe("Item E: capital share, Ending column, %"),
  deductionsPercent: percent.optional().describe("Item E: deductions share, Ending column, %"),
  decreasedBySale: z.boolean().optional().describe("Item E: checked, decrease due to sale"),
  decreasedByExchange: z
    .boolean()
    .optional()
    .describe("Item E: checked, decrease due to exchange of partnership interest"),
  capitalAccount: z
    .object(capitalAccount)
    .optional()
    .describe("Item F: the partner's capital account analysis"),
  section704cAtStart: signed.optional().describe("Item G: section 704(c) gain (loss), beginning"),
  section704cAtEnd: signed.optional().describe("Item G: section 704(c) gain (loss), ending"),
  scheduleK3Attached: z.boolean().optional().describe("Box 16: Schedule K-3 is attached"),
  scheduleK3: scheduleK3Part,
};

/* The statement a trustee attaches for the foreign taxes in box 14 code B. */
const foreignIncome: {
  [K in keyof K1ForeignIncomeStatement]-?: z.ZodType<K1ForeignIncomeStatement[K]>;
} = {
  grossIncome: amount.describe(
    "Gross income from foreign sources, its qualified dividends included",
  ),
  qualifiedDividends: amount
    .optional()
    .describe("The part of the foreign gross income that is qualified dividends"),
  country: z
    .string()
    .optional()
    .describe("The country the statement names, or RIC when the income came through a mutual fund"),
  incomeKind: z
    .enum(["dividends", "interest"])
    .describe("The kind of income the foreign tax was withheld on"),
};

const trust: PartShape<TrustK1FactValue> = {
  finalYearOfEntity: z
    .boolean()
    .optional()
    .describe("Part I item E: checked, this is the final Form 1041 for the estate or trust"),
  isEstate: z
    .boolean()
    .optional()
    .describe("True when the entity is an estate, false when it is a trust"),
  foreignIncome: z
    .object(foreignIncome)
    .optional()
    .describe(
      "The trustee's statement behind the foreign taxes in box 14 code B. Leave it out when the K-1 has no such statement",
    ),
};

export const ingestScheduleK1Input = z.object({
  year: z.number().int(),
  form: z
    .enum(["1120-S", "1065", "8865", "1041"])
    .describe(
      "The form the K-1 is for: 1120-S (S corporation), 1065 (partnership), 8865 (Schedule K-1 (Form 8865), a foreign partnership's), 1041 (estate or trust)",
    ),
  entityId: z
    .string()
    .optional()
    .describe(
      "A short stable id for the entity, such as 'kore-springs-stables'. Defaults to the slugified name. Pass the same id to correct this K-1 and to record-k1-holding. A second K-1 from the same entity has an id of its own.",
    ),
  ...correctsField,
  anotherForm: z
    .boolean()
    .optional()
    .describe(
      "True only for another K-1 from an entity that has one recorded: the other spouse's, or a second interest or account of the same owner. Pass a new entityId with it. Never for a corrected or amended K-1",
    ),
  onlyChanges: z
    .boolean()
    .optional()
    .describe(
      "True to add a statement to a K-1 recorded before, or to fix a box of it that was read wrong, with the same form and entityId. Not for an amended K-1: that is a whole new K-1 (corrects: true). Pass only what changes, and boxes [] when no box does. An entry in boxes replaces every recorded entry of the same box and code, so pass all the lines of that box. Any other part replaces the recorded one. The rest stays",
    ),
  entityName: z.string().describe("Part I: the entity's name as printed"),
  entityEin: z.string().describe("Part I item A: the entity's EIN"),
  finalK1: z.boolean().optional().describe("The Final K-1 box at the top is checked"),
  amendedK1: z.boolean().optional().describe("The Amended K-1 box at the top is checked"),
  boxes: z
    .array(boxSchema)
    .describe(
      "Part III: every amount, in the order printed, one entry per box and code. A box with several codes has one entry per code, and a box that takes a kind has one entry per line of its statement. Do not add, net or move amounts",
    ),
  section199A: z
    .object(section199A)
    .optional()
    .describe(
      "The section 199A statement (1120-S box 17 code V, 1065 box 20 code Z, 1041 box 14 code I), as printed. When it lists several trades or businesses, the first one",
    ),
  moreSection199A: z
    .array(z.object(section199A))
    .optional()
    .describe(
      "The other trades, businesses or aggregations on the same section 199A statement, one entry each. Never add two of them together: the wage limit is figured for each",
    ),
  sCorporation: z
    .object(sCorporation)
    .optional()
    .describe("Form 1120-S only: Part II items G to I and the box 14, 18 and 19 checkboxes"),
  partnership: z
    .object(partnership)
    .optional()
    .describe("Form 1065 only: Part I item D and Part II items G to N, boxes 16, 22 and 23"),
  foreignPartnership: z
    .object(foreignPartnership)
    .optional()
    .describe("Form 8865 only: Part I item A2, Part II items E to G, box 16"),
  trust: z.object(trust).optional().describe("Form 1041 only: Part I item E, estate or trust"),
  sourceNote: z.string().optional(),
});

export type IngestScheduleK1Input = z.infer<typeof ingestScheduleK1Input>;
