/*
 * The one vocabulary of K-1 items (README.md, layer 3). The three box tables
 * map every box and code to one of these types; every form after them reads
 * items by type, never by box. A type that groups many codes with different
 * destinations (credits, AMT items, other income) carries the code's meaning
 * in the item's detail, which the box table also sets.
 */

/*
 * What an item's amount does on the return:
 * - income: a signed amount that enters income (a loss is negative);
 * - subset: part of another item's amount (qualified dividends are part of
 *   ordinary dividends), so it adds nothing by itself;
 * - deduction: a positive amount the owner may deduct, subject to the limits;
 * - credit: a credit or a credit recapture;
 * - payment: tax paid for the owner (backup withholding, estimated tax);
 * - basis: an amount that moves the owner's basis but not income;
 * - information: what another form needs, not an amount of income.
 * The not_modeled type has role unknown: the table does not know its box or code.
 */
export type ItemRole =
  "income" | "subset" | "deduction" | "credit" | "payment" | "basis" | "information" | "unknown";

interface TypeInfo {
  label: string;
  role: ItemRole;
  /*
   * Portfolio income or deduction, which the passive rules skip
   * (irs-1120sk1-inst-2025::sec::portfolio-income::b01,
   * irs-1065k1-inst-2025::sec::portfolio-income::b01).
   */
  portfolio: boolean;
}

const income = (label: string, portfolio = false): TypeInfo => ({
  label,
  role: "income",
  portfolio,
});
const subset = (label: string, portfolio = false): TypeInfo => ({
  label,
  role: "subset",
  portfolio,
});
const deduction = (label: string, portfolio = false): TypeInfo => ({
  label,
  role: "deduction",
  portfolio,
});
const kind = (label: string, role: ItemRole): TypeInfo => ({ label, role, portfolio: false });

export const ITEM_TYPES = {
  ordinary_business_income: income("ordinary business income (loss)"),
  net_rental_real_estate_income: income("net rental real estate income (loss)"),
  other_net_rental_income: income("other net rental income (loss)"),
  guaranteed_payment_services: income("guaranteed payments for services"),
  guaranteed_payment_capital: income("guaranteed payments for capital"),
  guaranteed_payments_total: subset("total guaranteed payments"),
  interest: income("interest income", true),
  ordinary_dividends: income("ordinary dividends", true),
  qualified_dividends: subset("qualified dividends", true),
  royalties: income("royalties", true),
  net_short_term_capital_gain: income("net short-term capital gain (loss)", true),
  net_long_term_capital_gain: income("net long-term capital gain (loss)", true),
  collectibles_gain: subset("collectibles (28%) gain (loss)", true),
  unrecaptured_section_1250_gain: subset("unrecaptured section 1250 gain"),
  net_section_1231_gain: income("net section 1231 gain (loss)"),
  other_portfolio_income: income("other portfolio income (loss)", true),
  /*
   * A net gain or loss from section 1256 contracts, for Form 6781.
   *
   * DECISION (2026-12-23, by the author, passThrough-4): portfolio, so a K-1
   * with a passive business does not make it passive.
   * - Text A: the K-1's instructions count as portfolio income only what is
   *   "shown in boxes 5 through 9b and in box 11, code A"
   *   (irs-1065k1-inst-2025::sec::portfolio-income::b01), and code C is not there.
   * - Text B: passive activity income leaves out "gain or loss from the
   *   disposition of property that ... is held for investment"
   *   (irs-8582-inst-2025::sec::passive-activity-income::b01), and trading for
   *   the owners' account is not passive
   *   (irs-1065k1-inst-2025::sec::passive-activity-limitations::b03, item 5).
   * The engine follows text B, the rule itself; the K-1 states the net amount
   * apart from its business. A hedge's gain is ordinary and not in the box
   * (usc-26-2025::sec::s1256::f-3, (B)).
   */
  section_1256_gain: income("net gain (loss) from section 1256 contracts", true),
  /*
   * What the entity's own trade of trading securities or commodities made or
   * lost, stated apart from its ordinary business income. Never passive
   * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b03, item 5).
   *
   * DECISION (2026-12-23, by the author, passThrough-5): it goes on Schedule E
   * line 28, column (i) or (k), on a line of its own.
   * - Text A: no text gives a statement's trading amount a line. Of the boxes it
   *   can be in, box 13 code L says "Generally, you should report these amounts
   *   on Schedule A (Form 1040), line 16"
   *   (irs-1065k1-inst-2025::sec::box-13-other-deductions::b11), and Schedule 1
   *   line 8z takes "any taxable income not reported elsewhere"
   *   (irs-1040-inst-2025::sec::line-8z::b01).
   * - Text B: "Report each related item required to be reported on Schedule E
   *   (including items of income or loss stated separately on Schedule K-1) in
   *   the applicable column of a separate line"
   *   (irs-1040se-inst-2025::sec::line-28::b01).
   * The engine follows text B: the entity's statement says that the amount is
   * its trade's, as box 1 is.
   */
  trading_income: income("income (loss) from trading securities or commodities"),
  /* Canceled debt of the partnership, for Schedule 1 line 8c. */
  cancellation_of_debt: income("cancellation of debt"),
  /* An ordinary gain or loss that the K-1 sends to Form 4797 line 10. */
  form_4797_ordinary_gain: income("ordinary gain (loss) for Form 4797"),
  /* A net gain from casualties and thefts of business property, for Form 4684 line 34 column (c). */
  involuntary_conversion_gain: income("net gain (loss) from involuntary conversions"),
  other_income: income("other income (loss)"),
  section_179_deduction: deduction("section 179 deduction"),
  charitable_contribution: deduction("charitable contribution"),
  investment_interest_expense: deduction("investment interest expense", true),
  portfolio_deduction: deduction("deduction related to portfolio income", true),
  /*
   * A deduction "formerly deductible by individuals under section 67 subject to
   * the 2% AGI floor" (irs-1065k1-inst-2025::sec::box-13-other-deductions::b18),
   * such as a fund's management fee: it lowers the basis and nothing else.
   */
  nondeductible_portfolio_deduction: deduction(
    "deduction related to portfolio income that an individual cannot take",
    true,
  ),
  /* An expense that Schedule A line 16 lists, such as bond premium. */
  listed_itemized_deduction: deduction("itemized deduction listed on Schedule A line 16", true),
  /*
   * Code I of box 13 or box 12: "deductions allocable to royalties", on the
   * royalties' own Schedule E column
   * (irs-1065k1-inst-2025::sec::box-13-other-deductions::b09).
   */
  royalty_deduction: deduction("deduction related to royalty income", true),
  other_deduction: deduction("other deduction"),
  directly_apportioned_deduction: deduction("directly apportioned deduction"),
  estate_tax_deduction: deduction("estate tax deduction"),
  termination_deduction: deduction("excess deduction on termination"),
  /* A trust's box 11 code A: an adjustment to income on Schedule 1 line 24k, not an itemized deduction. */
  section_67e_termination_deduction: deduction(
    "excess deduction on termination (section 67(e) expenses)",
  ),
  /*
   * An ended trust's unused capital loss (box 11 codes C and D), a capital loss
   * of the beneficiary: "The net operating loss carryover and the capital loss
   * carryover are the same in the hands of a beneficiary as in the estate or
   * trust" (cfr-26-2025::sec::s1.642(h)-1::b).
   */
  short_term_loss_carryover: deduction("short-term capital loss carryover", true),
  long_term_loss_carryover: deduction("long-term capital loss carryover", true),
  net_operating_loss_carryover: deduction("net operating loss carryover"),
  self_employment_earnings: kind("net earnings (loss) from self-employment", "information"),
  gross_farming_fishing_income: kind("gross farming or fishing income", "information"),
  gross_nonfarm_income: kind("gross nonfarm income", "information"),
  /*
   * A partner's health insurance that the partnership paid (box 13 code M), for
   * Form 7206 and Schedule 1 line 17.
   *
   * DECISION (2026-12-23, by the author, passThrough-7): it moves no basis, and
   * no loss limit reads it.
   * - Text A: the Partner's Basis Worksheet lines 15a to 15t: "Enter the loss and
   *   deduction amounts for each item as reported on your Schedule K-1"
   *   (irs-1065k1-inst-2025::sec::line-14::b02), with a line "All other".
   * - Text B: the partnership reports the premiums "as guaranteed payments to be
   *   included in your gross income"
   *   (irs-7206-inst-2025::sec::general-instructions::b02), and the partner
   *   deducts "the amount paid during the taxable year for insurance"
   *   (usc-26-2025::sec::s162::l-1).
   * The engine follows text B: the partnership's own deduction is already in box
   * 1, and the partner's is not a share of it, so line 15 would take it twice.
   */
  medical_insurance: kind("amounts paid for medical insurance", "information"),
  // A general business credit for Form 3800 Part III; the detail names the credit.
  business_credit: kind("general business credit", "credit"),
  credit: kind("credit", "credit"),
  /*
   * Tax a RIC or REIT paid on undistributed capital gains: Schedule 3 line 13a
   * (irs-1065k1-inst-2025::sec::box-15-credits::b04, irs-1120sk1-inst-2025::sec::box-13-credits::b05).
   */
  undistributed_capital_gains_credit: kind("undistributed capital gains credit", "credit"),
  credit_recapture: kind("credit recapture", "credit"),
  /* Form 8611 line 8: a recapture the entity figured (irs-8611-form-2025::sec::face-page-1::b02). */
  low_income_housing_recapture_42j5: kind(
    "recapture of low-income housing credit (section 42(j)(5))",
    "credit",
  ),
  low_income_housing_recapture: kind("recapture of low-income housing credit (other)", "credit"),
  backup_withholding: kind("backup withholding", "payment"),
  estimated_tax_payment: kind("estimated tax payment", "payment"),
  tax_exempt_interest: kind("tax-exempt interest income", "basis"),
  other_tax_exempt_income: kind("other tax-exempt income", "basis"),
  nondeductible_expenses: kind("nondeductible expenses", "basis"),
  distribution: kind("distribution", "basis"),
  loan_repayment: kind("repayment of loans from shareholders", "basis"),
  foreign_tax_paid: kind("foreign taxes paid or accrued", "basis"),
  amt_item: kind("alternative minimum tax item", "information"),
  investment_income: kind("investment income", "information"),
  investment_expenses: kind("investment expenses", "information"),
  net_investment_income: kind("net investment income information", "information"),
  section_199a_information: kind("section 199A information", "information"),
  gross_receipts_448c: kind("gross receipts for section 448(c)", "information"),
  /*
   * Form 8990 Schedule A and Schedule B (irs-1065k1-inst-2025::sec::box-13-other-deductions::b11,
   * ::part-xiii::b02; irs-1120sk1-inst-2025::sec::box-17-other-information::b15).
   * Excess business interest expense lowers the partner's basis but is not a
   * deduction this year, so its role is basis.
   */
  excess_business_interest_expense: kind("excess business interest expense", "basis"),
  excess_taxable_income: kind("excess taxable income", "information"),
  excess_business_interest_income: kind("excess business interest income", "information"),
  other_information: kind("other information", "information"),
  /*
   * What the partnership or S corporation tells an owner who needs nothing from
   * it: it is for another kind of partner, or is already in another box.
   */
  information_only: kind("information with no entry on an individual's return", "information"),
  not_modeled: kind("a box or code the engine does not know", "unknown"),
} as const satisfies Record<string, TypeInfo>;

/* The closed list of item types. */
export type ItemType = keyof typeof ITEM_TYPES;

/*
 * Rental activities: passive for every owner but a real estate professional
 * (irs-1120sk1-inst-2025::sec::passive-activity-limitations::b01, ::b02), and
 * net investment income whoever participates (irs-8960-inst-2025::sec::passive-activity::b01).
 */
export const RENTAL_TYPES: ReadonlyArray<ItemType> = [
  "net_rental_real_estate_income",
  "other_net_rental_income",
];

/*
 * How a rental is named next to the K-1's other activities: "enter a
 * description of the related item" on its own line of Schedule E line 28
 * (irs-1040se-inst-2025::sec::line-28::b01), and in Form 8582's parts.
 */
export const RENTAL_DESCRIPTION: Partial<Record<ItemType, string>> = {
  net_rental_real_estate_income: "rental real estate",
  other_net_rental_income: "other rental",
};

/*
 * Income that a K-1 sends to a form other than Schedule E Part II: no passive
 * stage sorts it here. A gain of a passive activity can still free a passive
 * loss on Form 8582, which the engine does not figure (otherFormIncome.ts).
 */
export const ON_ANOTHER_FORM: ReadonlyArray<ItemType> = [
  "cancellation_of_debt",
  "form_4797_ordinary_gain",
  "involuntary_conversion_gain",
];

/*
 * A trust K-1's deductions that no activity gave the beneficiary, so neither
 * the at-risk nor the passive rules read them: the ended trust's own excess
 * deductions, on Schedule 1 line 24k
 * (irs-1041k1-inst-2025::sec::box-11-code-a-excess-deductions-on::b01) and
 * Schedule A (::box-11-code-b-excess-deductions-on::b01), and the deduction for
 * the estate tax on income in respect of a decedent
 * (::box-10-estate-tax-deduction-including-certain::b01).
 */
export const TRUST_OWN_DEDUCTIONS: ReadonlyArray<ItemType> = [
  "section_67e_termination_deduction",
  "termination_deduction",
  "estate_tax_deduction",
];

export function roleOf(type: ItemType): ItemRole {
  return ITEM_TYPES[type].role;
}

export function isPortfolio(type: ItemType): boolean {
  return ITEM_TYPES[type].portfolio;
}

export function labelOf(type: ItemType): string {
  return ITEM_TYPES[type].label;
}

/* A loss or a deduction: an item the four loss limits can hold back. */
export function isLossOrDeduction(type: ItemType, amount: number | undefined): boolean {
  const role = roleOf(type);
  if (role === "deduction") return (amount ?? 0) !== 0;
  if (role === "income" || role === "unknown") return (amount ?? 0) < 0;
  return false;
}
