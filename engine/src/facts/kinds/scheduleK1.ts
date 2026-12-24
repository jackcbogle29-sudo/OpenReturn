/*
 * The Schedule K-1 an individual receives, one fact per K-1: from a partnership
 * (Form 1065), a foreign partnership (Form 8865), an S corporation (Form
 * 1120-S) or an estate or trust (Form 1041).
 * Category k1. Each fact holds the boxes as the form prints them, and the
 * statements a box points to when a form reads them. Nothing here is
 * interpreted: the box tables in federal/passThrough/ turn each box into an
 * item, and the owner's own answers (participation, basis, carried losses) are
 * the holding fact (k1Holding.ts). The engine never computes the entity's
 * return (Form 1065, 1120-S or 1041).
 */

type FactRow = { key: string; value: unknown; category: string };

/* The form the K-1 belongs to. */
export type K1Form = "1065" | "8865" | "1120-S" | "1041";

/* The two partnership K-1s: Schedule K-1 (Form 1065) and Schedule K-1 (Form 8865). */
export type PartnershipK1Form = "1065" | "8865";

/*
 * What the entity's statement says an amount is, for a box whose title does
 * not say it:
 * - other portfolio and "other" boxes: Form 1065 box 11 codes A and ZZ, box 13
 *   codes L and ZZ, box 20 codes AK and ZZ; Form 1120-S box 10 codes A and ZZ,
 *   box 12 codes L and ZZ, box 17 code ZZ. The entity must "attach a statement
 *   to tell you what kind of portfolio income is reported"
 *   (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01);
 * - a section 1231 gain or loss (Form 1065 box 10, Form 1120-S box 9) on a K-1
 *   with more than one activity: a statement "will identify the section 1231
 *   gain (loss) from each activity"
 *   (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01);
 * - an unrecaptured section 1250 gain (Form 1065 box 9c, Form 1120-S box 8c) with
 *   more than one source: a statement "shows the amount for each type"
 *   (irs-1065k1-inst-2025::sec::box-9c-unrecaptured-section-1250-gain::b01);
 * - a trust's box 11 code B: "The fiduciary will provide you with a statement
 *   of allowable deductions" (irs-1041k1-inst-2025::sec::box-11-code-b-excess-deductions-on::b01).
 *
 * The kinds copy the statement; nothing classifies here:
 * - trading: a gain, loss, income or expense of the entity's own trade of
 *   trading securities or commodities, a mark-to-market gain (box 20 code AK)
 *   among them (irs-1065k1-inst-2025::sec::part-xiii::b05);
 * - ordinary_portfolio: portfolio income that is not interest, a dividend, a
 *   royalty or a capital gain;
 * - short_term_gain, long_term_gain: a capital gain or loss, signed;
 * - section_1256: a net gain or loss from section 1256 contracts;
 * - business, rental_real_estate, other_rental: an amount of the same activity
 *   as the K-1's ordinary business income, net rental real estate income or
 *   other net rental income (boxes 1, 2 and 3); of box 9c, the gain on the entity's
 *   own property;
 * - investment_interest: interest on debt that carries investments;
 * - listed_itemized: an expense that Schedule A line 16 lists, such as bond
 *   premium (irs-1040sa-inst-2025::sec::other-itemized-deductions-2::b01);
 * - not_deductible: an expense with no deduction in 2025, such as a fund's
 *   management fee to an investor (irs-1065k1-inst-2025::sec::box-13-other-deductions::b18);
 * - state_income_tax, real_estate_tax, personal_property_tax,
 *   home_mortgage_interest: an itemized deduction of its own Schedule A line;
 * - information: the statement says the amount is also in another box, or is
 *   not an amount of income or deduction;
 * - other: the statement names something else; of box 9c, a gain from an interest in
 *   another partnership, an estate, a trust, a mutual fund or a REIT.
 * A form takes a kind only where its rule names the box and the kind; every
 * other pair is a gap, as "other" is, and never dropped.
 */
export const K1_BOX_KINDS = [
  "trading",
  "ordinary_portfolio",
  "short_term_gain",
  "long_term_gain",
  "section_1256",
  "business",
  "rental_real_estate",
  "other_rental",
  "investment_interest",
  "listed_itemized",
  "not_deductible",
  "state_income_tax",
  "real_estate_tax",
  "personal_property_tax",
  "home_mortgage_interest",
  "information",
  "other",
] as const;

export type K1BoxKind = (typeof K1_BOX_KINDS)[number];

/*
 * One amount the K-1 prints in Part III: the box ("1", "4a", "17"), the code
 * where the box has codes ("V", "ZZ"), and the amount, signed (a loss is
 * negative). The amount is absent when the K-1 prints "STMT" for an item that
 * is an attached statement only (irs-1120sk1-inst-2025::sec::specific-instructions::b03).
 * A box that K1_BOX_KINDS names has one entry for each line of its statement,
 * so two entries can have the same box and code.
 */
export interface K1Box {
  box: string;
  code?: string;
  amount?: number;
  /* Absent on such a box: nobody has read its statement yet. */
  kind?: K1BoxKind;
  /*
   * The statement line's own words, for a form line that lists the type of each
   * amount (Schedule 1 line 8z, irs-1040-inst-2025::sec::line-8z::b01; Schedule A line 16).
   */
  description?: string;
}

/*
 * One trade or business on the section 199A statement: S corporation box 17
 * code V (irs-1120sk1-inst-2025::sec::box-17-other-information::b11, ::b12), partnership
 * box 20 code Z, trust box 14 code I. Amounts as the statement prints them.
 */
export interface Section199AStatement {
  /* The trade or business, as the statement names it. */
  businessName?: string;
  /*
   * QBI (qualified business income or loss) of the trade or business, signed.
   * Absent on a statement that names no trade or business: a trust's statement
   * may hold only section 199A dividends
   * (irs-1041k1-inst-2025::sec::box-14-other-information::b05).
   */
  qualifiedBusinessIncome?: number;
  /*
   * The statement's section 1231 gain or loss of the trade or business, signed.
   * It is a line of its own and no part of qualifiedBusinessIncome: "a section
   * 1231 gain or loss is only includible in QBI if it isn't capital gain or
   * loss" (irs-8995-inst-2025::sec::determining-your-qualified-business::b06),
   * and Form 4797 decides that on the owner's return (federal/qbi/form4797.ts).
   */
  section1231Income?: number;
  /* W-2 wages allocable to the QBI (Form 8995-A line 4). */
  w2Wages?: number;
  /* UBIA of qualified property (Form 8995-A line 7). */
  qualifiedPropertyUbia?: number;
  /* The statement marks it a specified service trade or business. */
  specifiedService?: boolean;
  /* Section 199A dividends (qualified REIT dividends). */
  section199ADividends?: number;
  /* Qualified PTP income (partnership statements only). */
  qualifiedPtpIncome?: number;
}

/* Part I: the entity, common to the three forms. */
interface K1Entity {
  /* The entity's name as Part I prints it. */
  entityName: string;
  /* The entity's EIN (Part I item A). */
  entityEin: string;
  /* The "Final K-1" box at the top (irs-1041k1-inst-2025::sec::specific-instructions::b01). */
  finalK1?: boolean;
  /* The "Amended K-1" box at the top. */
  amendedK1?: boolean;
  /* Part III: the amounts, in the order printed. */
  boxes: K1Box[];
  /* The section 199A statement, when the K-1 has one: its first (often its only) trade or business. */
  section199A?: Section199AStatement;
  /*
   * The statement's other trades, businesses or aggregations, one entry each:
   * the W-2 wages and UBIA are those "of each qualified trade, business, or
   * aggregation" (irs-1065k1-inst-2025::sec::box-20-other-information::b18), so
   * they are never added together.
   */
  moreSection199A?: Section199AStatement[];
}

/*
 * One country's passive income and tax on Schedule K-3, as the schedule prints
 * them: Part II Section 1 gives the income on a line for each kind, "by country
 * and by category of income" (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b01),
 * and Part III gives the tax "by country and by category of income" (::b10),
 * not by kind of income. U.S. dollars, cents kept, never negative. The line
 * numbers are the 2025 schedule's own (federal/passThrough/QUESTIONS.md item 45).
 */
export interface K3CountryIncome {
  /*
   * Form 1116 line i: the country's name, as a Form 1099-INT states it (the
   * schedule prints a two-letter code), or "RIC" for income passed through from
   * a mutual fund (irs-1116-inst-2025::sec::specific-instructions::b02).
   */
  country: string;
  /* Part II Section 1 line 6. */
  interest?: number;
  /* Line 7: ordinary dividends, which leave out line 8. */
  ordinaryDividends?: number;
  /* Line 8. */
  qualifiedDividends?: number;
  /* The direct foreign taxes, paid or accrued (Part III Section 4 line 1; Form 1120-S: Section 3 line 1). */
  foreignTax?: number;
}

/*
 * What the owner's Schedule K-3 (Form 1065, 8865 or 1120-S) says for an
 * individual who is a U.S. citizen or resident: the foreign tax credit reads it
 * and not the K-1's tax ("See Schedule K-3 to complete your Form 1116",
 * irs-1065k1-inst-2025::sec::box-21-foreign-taxes-paid-or::b01). A schedule
 * with nothing for the owner has no rows and otherParts false. Absent: nobody
 * has read the schedule yet.
 *
 * The rows are passive category income: column (c), and for a limited partner
 * with less than 10% also a row for each amount in columns (b), (d) and (e),
 * since such a partner "must generally categorize" all of it as passive
 * (irs-1116-inst-2025::sec::general-information-for-partners-and-s::b01).
 */
export interface K1ScheduleK3 {
  foreignIncome: K3CountryIncome[];
  /*
   * Part II Section 2, the same columns, lines 25 to 38 and 44 to 50: the
   * deductions "allocated and apportioned" to that income, Form 1116 line 2
   * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b07).
   * The schedule does not split them by country: "you may use any reasonable
   * method to allocate" them (::general-information-for-partners-and-s::b01).
   * Absent: none.
   */
  relatedDeductions?: number;
  /*
   * Part II Section 2 lines 39 to 43, every column: interest expense, which
   * Form 1116 line 4b apportions
   * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b08,
   * ::b09). Absent: none.
   */
  interestExpense?: number;
  /*
   * Part II Section 1 line 24 column (g): the owner's share of the entity's
   * total gross income, U.S. and foreign, for Form 1116 line 3e: "Combine your
   * distributive share of 'Total gross income' from Schedule K-3 with all of
   * your other gross income"
   * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b06).
   * Absent: not stated, so line 3e cannot count income that the K-1 reports
   * only net (Schedule E).
   */
  totalGrossIncome?: number;
  /*
   * True when the schedule has an amount for this owner that no field above
   * holds (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3,
   * the blocks named here):
   * - foreign gross income on another line of Part II Section 1, a loss in its
   *   Section 2, or an expense other than interest in Section 2 column (f);
   * - an amount in columns (b), (d) or (e) when the owner is not a limited
   *   partner with less than 10%: it is not passive category income;
   * - an amount in column (f) when the owner's tax home is in a foreign
   *   country; for every other owner it is U.S. source income (::b02 to ::b05);
   * - foreign oil and gas taxes, a splitter arrangement, high-taxed income or a
   *   partner loan (Part I; ::b12), a reduction of taxes or a foreign tax
   *   redetermination (::b11);
   * - a distribution from a foreign corporation, an inclusion of a controlled
   *   foreign corporation (section 951(a) or 951A), or a passive foreign
   *   investment company.
   * The parts only a corporation or a foreign partner uses do not count
   * (section 250, section 960, base erosion, a foreign partner's income).
   */
  otherParts: boolean;
  /*
   * True once somebody read both papers again because the schedule shows more
   * foreign interest, dividends or tax than the K-1's own box (k1Questions/paperRules.ts):
   * the amounts above stand. It only ends that question.
   */
  comparedWithK1?: boolean;
}

/* Every trade, business or aggregation on the K-1's section 199A statement, in order. */
export function section199AStatementsOf(
  k1: Pick<K1Entity, "section199A" | "moreSection199A">,
): Section199AStatement[] {
  return [...(k1.section199A === undefined ? [] : [k1.section199A]), ...(k1.moreSection199A ?? [])];
}

/* Schedule K-1 (Form 1120-S): a shareholder's share. */
export interface SCorporationK1FactValue extends K1Entity {
  form: "1120-S";
  /* Part II item G: the current year allocation percentage. */
  allocationPercent?: number;
  /* Part II item H: the shareholder's number of shares, beginning and end of the year. */
  sharesAtStart?: number;
  sharesAtEnd?: number;
  /* Part II item I: loans from the shareholder, beginning and end of the year. */
  loansAtStart?: number;
  loansAtEnd?: number;
  /* Box 14: Schedule K-3 is attached (irs-1120sk1-inst-2025::sec::box-14-international-transactions::b01). */
  scheduleK3Attached?: boolean;
  /* What that schedule says, or one the corporation sent when asked. */
  scheduleK3?: K1ScheduleK3;
  /* Box 18: more than one activity for at-risk purposes (::box-18-more-than-one-activity-for-at-risk). */
  moreThanOneAtRiskActivity?: boolean;
  /* Box 19: more than one activity for passive activity purposes (::box-19-more-than-one-activity-for-passive). */
  moreThanOnePassiveActivity?: boolean;
}

/* Schedule K-1 (Form 1065) Part II item K1: the partner's share of liabilities, at the end of the year. */
export interface PartnerLiabilities {
  nonrecourse?: number;
  qualifiedNonrecourseFinancing?: number;
  recourse?: number;
}

/* Item L: the partner's capital account, tax basis method (irs-1065k1-inst-2025::sec::item-l::b01). */
export interface PartnerCapitalAccount {
  beginning?: number;
  contributed?: number;
  currentYearNetIncome?: number;
  otherIncreaseOrDecrease?: number;
  withdrawalsAndDistributions?: number;
  ending?: number;
}

/*
 * The header items the two partnership K-1s share, under the Form 1065 K-1's
 * names: Schedule K-1 (Form 8865) items E and F follow "the instructions for
 * the corresponding Schedule K-1 (Form 1065), items J and L"
 * (irs-8865-inst-2025::sec::general-reporting-instructions-for-schedule-k-1::b01),
 * and its item G is the Form 1065 K-1's item N.
 */
interface PartnerK1Header extends K1Entity {
  /* Item J (8865: item E): profit, loss and capital shares at the end of the year, in percent (::item-j::b01). */
  profitPercent?: number;
  lossPercent?: number;
  capitalPercent?: number;
  /* Item J (8865: item E): the interest decreased by a sale or an exchange this year (::item-j::b01). */
  decreasedBySale?: boolean;
  decreasedByExchange?: boolean;
  /* Item L (8865: item F). */
  capitalAccount?: PartnerCapitalAccount;
  /* Item N (8865: item G): net unrecognized section 704(c) gain or loss, beginning and end (::item-n::b01). */
  section704cAtStart?: number;
  section704cAtEnd?: number;
  /* Box 16: Schedule K-3 is attached (::box-16-international-transactions). */
  scheduleK3Attached?: boolean;
  /* What that schedule says, or one the partnership sent when asked. */
  scheduleK3?: K1ScheduleK3;
}

/* Schedule K-1 (Form 1065): a partner's share. */
export interface PartnershipK1FactValue extends PartnerK1Header {
  form: "1065";
  /* Part I item D: a publicly traded partnership (irs-1065k1-inst-2025::sec::specific-instructions::b01). */
  publiclyTraded?: boolean;
  /* The partnership is a foreign partnership (Schedule E line 28 column (c)). */
  foreignPartnership?: boolean;
  /* Part II item G: general partner or LLC member-manager, or limited partner or other LLC member. */
  partnerType?: "general" | "limited";
  /*
   * Part II item I2: "If this partner is a retirement plan (IRA/SEP/Keogh/etc.), check
   * here" (Schedule K-1 (Form 1065) 2025; the corpus has its instructions only,
   * passThrough/QUESTIONS.md item 1). Such a K-1 is not its owner's (passThrough/routing.ts).
   */
  retirementPlan?: boolean;
  /*
   * Item K1, at the beginning and the end of the year (::item-k1::b01): the
   * Partner's Basis Worksheet lines 3b and 3a (irs-1065k1-inst-2025::sec::line-3a::b01,
   * ::line-3b::b01). Both absent: the K-1 shows no share of liabilities.
   */
  liabilitiesAtStart?: PartnerLiabilities;
  liabilitiesAtEnd?: PartnerLiabilities;
  /* Item K3: the partner's share of liabilities is subject to guarantees (::item-k3::b01). */
  liabilitiesGuaranteed?: boolean;
  /* Item M: contributed property with a built-in gain or loss (::item-m::b01). */
  contributedBuiltInGainProperty?: boolean;
  /* Box 22: more than one activity for at-risk purposes (::box-22-more-than-one-activity-for). */
  moreThanOneAtRiskActivity?: boolean;
  /* Box 23: more than one activity for passive activity purposes (::box-23-more-than-one-activity-for). */
  moreThanOnePassiveActivity?: boolean;
}

/* Schedule K-1 (Form 8865) item E: the partner's shares at one end of the year, in percent. */
export interface PartnerShares {
  profit?: number;
  loss?: number;
  capital?: number;
  deductions?: number;
}

/*
 * Schedule K-1 (Form 8865): a partner's share in a foreign partnership. A
 * Category 1 or 2 filer of Form 8865 completes it for his own direct interest
 * (irs-8865-inst-2025::sec::schedule-k-1::b01). Its boxes 1 to 21 are the Form
 * 1065 K-1's: "Information concerning each of the boxes and codes is available
 * in the Partner's Instructions for Schedule K-1 (Form 1065)"
 * (irs-8865-inst-2025::sec::item-a2::b02). Its face prints no share of
 * liabilities (Form 8865 item C has the filer's), no general or limited
 * partner box, no publicly traded box and no boxes 22 and 23. The fields of
 * items E (the end of the year), F and G use the Form 1065 K-1's names.
 */
export interface ForeignPartnershipK1FactValue extends PartnerK1Header {
  form: "8865";
  /* Part I item A2: the reference ID number, for a partnership with no EIN (item-a2::b01). */
  referenceId?: string;
  /* Item E, the Beginning column; the Ending column is profitPercent, lossPercent and capitalPercent. */
  sharesAtStart?: PartnerShares;
  /* Item E, the Deductions row, Ending column. */
  deductionsPercent?: number;
}

/*
 * The trustee's statement of the foreign-source income behind the foreign taxes
 * on a K-1 (Form 1041). The K-1 box gives only the tax; Form 1116 line 1a needs
 * the income and its qualified dividends (irs-1116-inst-2025::sec::qualified-dividends-and-capital-gain-tax::b02).
 * The election to claim the credit without Form 1116 does not need it. Amounts
 * in U.S. dollars, cents kept.
 */
export interface K1ForeignIncomeStatement {
  /* Gross income from foreign sources, its qualified dividends included. */
  grossIncome: number;
  /* The part of grossIncome that is qualified dividends. Absent: none. */
  qualifiedDividends?: number;
  /*
   * Form 1116 line i: the country the statement names, or "RIC" when the income
   * passed through from a mutual fund (irs-1116-inst-2025::sec::specific-instructions::b02).
   * Absent: no column has a country, and line i is a gap.
   */
  country?: string;
  /* The Part II column the tax goes in: (q) dividends or (s) interest. */
  incomeKind: "dividends" | "interest";
}

/* Schedule K-1 (Form 1041): a beneficiary's share. */
export interface TrustK1FactValue extends K1Entity {
  form: "1041";
  /* Item E: this is the final year of the estate or trust (irs-1041k1-inst-2025::sec::specific-instructions::b01). */
  finalYearOfEntity?: boolean;
  /* An estate (true) or a trust (false). */
  isEstate?: boolean;
  /* The statement behind the foreign taxes (box 14 code B), when the trustee gives one. */
  foreignIncome?: K1ForeignIncomeStatement;
}

export type K1FactValue =
  | SCorporationK1FactValue
  | PartnershipK1FactValue
  | ForeignPartnershipK1FactValue
  | TrustK1FactValue;

/* A partner's K-1, from a partnership or a foreign partnership. */
export type PartnerK1FactValue = PartnershipK1FactValue | ForeignPartnershipK1FactValue;

/*
 * Every rule for a partnership K-1 applies to Schedule K-1 (Form 8865) too:
 * its boxes and codes are the Form 1065 K-1's (irs-8865-inst-2025::sec::item-a2::b02,
 * ::list-of-codes-used-for-schedule-k-1-form-8865::b01).
 */
export function isPartnershipK1Form(form: K1Form | undefined): form is PartnershipK1Form {
  return form === "1065" || form === "8865";
}

export function isPartnerK1(k1: K1FactValue): k1 is PartnerK1FactValue {
  return isPartnershipK1Form(k1.form);
}

/* What the K-1's Schedule K-3 says; undefined on a trust's K-1, which has none, and while nobody has read it. */
export const scheduleK3Of = (k1: K1FactValue): K1ScheduleK3 | undefined =>
  k1.form === "1041" ? undefined : k1.scheduleK3;

export const K1_CATEGORY = "k1";

/*
 * Category "k1", true or false: a Form 1099-INT, 1099-OID, 1099-DIV or 1099-B
 * on the return reports part of the same income that a foreign partnership's
 * Schedule K-1 reports. "If you received both Schedule K-1 and Form 1099 for the same type
 * and source of partnership income, report on Schedule E only the income shown
 * on Schedule K-1" (irs-1040se-inst-2025::sec::foreign-partnerships::b01). Asked
 * when such a K-1 has interest, dividends or a capital gain and the return has
 * one of those Forms 1099 (federal/passThrough/foreign1099Overlap.ts).
 * Question: "Does any Form 1099-INT, 1099-OID, 1099-DIV or 1099-B you received
 * report your share of income that the foreign partnership's Schedule K-1 also
 * reports?"
 */
export const FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY = "pass_through.foreign_partnership_1099_overlap";

/* The key prefix of each form's K-1 fact. */
const K1_PREFIX: Record<K1Form, string> = {
  "1065": "k1.partnership.",
  "8865": "k1.foreign_partnership.",
  "1120-S": "k1.s_corporation.",
  "1041": "k1.trust.",
};

/*
 * The key holds an id that Cade chooses once for the entity, so a corrected
 * K-1 updates the same fact. The holding fact for the entity uses the same id
 * (makeK1HoldingFactKey).
 */
export function makeSCorporationK1FactKey(entityId: string): string {
  return `${K1_PREFIX["1120-S"]}${entityId}`;
}

export function makePartnershipK1FactKey(entityId: string): string {
  return `${K1_PREFIX["1065"]}${entityId}`;
}

export function makeForeignPartnershipK1FactKey(entityId: string): string {
  return `${K1_PREFIX["8865"]}${entityId}`;
}

export function makeTrustK1FactKey(entityId: string): string {
  return `${K1_PREFIX["1041"]}${entityId}`;
}

/* The form whose key this is, or undefined for a key that is not a K-1. */
export function k1FormOfKey(key: string): K1Form | undefined {
  const forms = Object.keys(K1_PREFIX) as K1Form[];
  return forms.find((form) => {
    const prefix = K1_PREFIX[form];
    return (
      key.startsWith(prefix) && key.length > prefix.length && !key.includes(".", prefix.length)
    );
  });
}

export function isK1FactKey(key: string): boolean {
  return k1FormOfKey(key) !== undefined;
}

/* The entity id in a K-1 key: the part after the form's prefix. */
export function k1EntityIdOf(key: string): string | undefined {
  const form = k1FormOfKey(key);
  return form === undefined ? undefined : key.slice(K1_PREFIX[form].length);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isSignedAmount = (value: unknown): boolean =>
  typeof value === "number" && Number.isFinite(value);

const isOptionalSigned = (value: unknown): boolean => value === undefined || isSignedAmount(value);

const isOptionalAmount = (value: unknown): boolean =>
  value === undefined || (isSignedAmount(value) && (value as number) >= 0);

const isOptionalText = (value: unknown): boolean =>
  value === undefined || typeof value === "string";

const isOptionalBoolean = (value: unknown): boolean =>
  value === undefined || typeof value === "boolean";

const isOptionalKind = (value: unknown): boolean =>
  value === undefined || (K1_BOX_KINDS as ReadonlyArray<unknown>).includes(value);

const isBox = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.box === "string" &&
  value.box.length > 0 &&
  isOptionalText(value.code) &&
  isOptionalSigned(value.amount) &&
  isOptionalKind(value.kind) &&
  isOptionalText(value.description);

const isStatement = (value: unknown): boolean =>
  value === undefined ||
  (isRecord(value) &&
    isOptionalSigned(value.qualifiedBusinessIncome) &&
    isOptionalSigned(value.section1231Income) &&
    isOptionalText(value.businessName) &&
    isOptionalAmount(value.w2Wages) &&
    isOptionalAmount(value.qualifiedPropertyUbia) &&
    isOptionalBoolean(value.specifiedService) &&
    isOptionalSigned(value.section199ADividends) &&
    isOptionalSigned(value.qualifiedPtpIncome));

/* The other trades or businesses: each entry is a statement, never an empty place in the list. */
const isMoreStatements = (value: unknown): boolean =>
  value === undefined ||
  (Array.isArray(value) && value.every((entry) => entry !== undefined && isStatement(entry)));

const isCountryIncome = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.country === "string" &&
  value.country.length > 0 &&
  isOptionalAmount(value.interest) &&
  isOptionalAmount(value.ordinaryDividends) &&
  isOptionalAmount(value.qualifiedDividends) &&
  isOptionalAmount(value.foreignTax);

/* The rows and otherParts are required: a schedule read in part never looks like one with nothing on it. */
const isScheduleK3 = (value: unknown): boolean =>
  value === undefined ||
  (isRecord(value) &&
    Array.isArray(value.foreignIncome) &&
    value.foreignIncome.every(isCountryIncome) &&
    isOptionalAmount(value.relatedDeductions) &&
    isOptionalAmount(value.interestExpense) &&
    isOptionalAmount(value.totalGrossIncome) &&
    (value.comparedWithK1 === undefined || typeof value.comparedWithK1 === "boolean") &&
    typeof value.otherParts === "boolean");

const isForeignIncome = (value: unknown): boolean =>
  value === undefined ||
  (isRecord(value) &&
    isOptionalAmount(value.grossIncome) &&
    value.grossIncome !== undefined &&
    isOptionalAmount(value.qualifiedDividends) &&
    isOptionalText(value.country) &&
    (value.incomeKind === "dividends" || value.incomeKind === "interest"));

/* The fields every K-1 has, and its statements; the header answers each form adds are optional and not checked. */
function isK1(value: unknown, form: K1Form): value is K1FactValue {
  return (
    isRecord(value) &&
    value.form === form &&
    typeof value.entityName === "string" &&
    typeof value.entityEin === "string" &&
    Array.isArray(value.boxes) &&
    value.boxes.every(isBox) &&
    isOptionalBoolean(value.finalK1) &&
    isStatement(value.section199A) &&
    isMoreStatements(value.moreSection199A) &&
    isScheduleK3(value.scheduleK3) &&
    isForeignIncome(value.foreignIncome)
  );
}

/* Each K-1 fact whose fields have their types; a malformed one is left out and listed. */
export function readK1Facts(facts: ReadonlyArray<FactRow>): {
  k1s: Array<{ key: string; value: K1FactValue }>;
  malformedKeys: string[];
} {
  const rows = facts
    .filter((fact) => fact.category === K1_CATEGORY)
    .map((fact) => ({ ...fact, form: k1FormOfKey(fact.key) }))
    .filter((fact) => fact.form !== undefined);
  const wellFormed = (row: (typeof rows)[number]) => isK1(row.value, row.form as K1Form);
  return {
    k1s: rows.filter(wellFormed).map((row) => ({ key: row.key, value: row.value as K1FactValue })),
    malformedKeys: rows.filter((row) => !wellFormed(row)).map((row) => row.key),
  };
}
