import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree;
 * they were given Schedule 1 line 5. { cite, work } is a hand calculation from the
 * text it names. A line that adds other lines takes them in whole dollars.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const ROUNDING = "irs-1040-inst-2025::sec::rounding-off-to-whole::b01";
const TAX_COMPUTATION = "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::b0";
const PART_I = "irs-1040se-face-2025::sec::face-part-i::b0";
const PART_V = "irs-1040se-face-2025::sec::face-part-v::b01";
const ROYALTIES = "irs-1040se-inst-2025::sec::line-4::b0";
const EXPENSES = "irs-1040se-inst-2025::sec::general-instructions-for-lines-5-through-21::b01";
const DEPLETION = "irs-pub-225-2025::sec::percentage-depletion::b01";
const FORM_4835 = "irs-4835-inst-2025::sec::face-part-i";

export const expected: FamilyExpected = {
  /*
   * Form 1040; Schedule 1 (the gambling win, and what Schedule E carries); Schedule
   * E (three royalty properties, the grass rent on a second page 1, and the net of
   * Form 4835 on line 40); Form 4835 (the crop share). No Schedule B: interest of
   * $1,500 or less. No Form 8582: no activity has a loss. No Form 4562: depletion is
   * not on it, and nothing was placed in service in 2025. No Form 8995: a royalty is
   * no business, and by their answers neither is the land they let. No Form 8960:
   * the income is under $250,000. No Form 6251: the minimum tax, 9,512, is under the
   * regular one. No Form 2210: a quarter of 90% of the tax is 4,744, and each
   * quarter had 2,812 of withholding and a payment of 2,000. No state return: Texas
   * has no income tax.
   */
  files: ["form-1040", "schedule-1", "schedule-e", "form-4835"],
  lines: {
    "form-1040.line.1a": [
      86_488,
      { cite: "irs-1040-inst-2025::sec::line-1a::b01", work: "box 1: 86,488.15" },
    ],
    "form-1040.line.1z": [
      86_488,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      902,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "902.17, one Form 1099-INT" },
    ],
    /*
     * Fully taxable, so line 5a stays blank: "enter the total pension or annuity payments ... on line
     * 5b; don't make an entry on line 5a". The app fills it, as for oldacre.
     */
    "form-1040.line.5b": [
      37_680,
      {
        cite: "irs-1040-inst-2025::sec::attach-form-s-1099-r-to-2::b01",
        work: "boxes 1 and 2a: 12 x 3,140.00 = 37,680.00, all of it taxable",
      },
    ],
    "form-1040.line.8": [48_513, "tenforty", { cite: `${FORM_1040}1::b04`, work: "Schedule 1" }],
    "form-1040.line.9": [173_583, "taxcalc", "tenforty"], // 86,488 + 902 + 37,680 + 48,513
    "form-1040.line.11a": [173_583, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [173_583, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [31_500, "taxcalc", "tenforty", "policyengine"], // both under 65
    "form-1040.line.14": [
      31_500,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [142_083, "taxcalc", "tenforty", "policyengine"], // 173,583 - 31,500
    "form-1040.line.16": [
      21_086,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: TAX_COMPUTATION, work: "142,083 x 22% - 10,172.00 = 21,086.26" },
    ],
    "form-1040.line.18": [21_086, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.22": [21_086, "taxcalc", "tenforty"],
    "form-1040.line.24": [21_086, "taxcalc", "tenforty"],
    "form-1040.line.25a": [
      6302,
      { cite: "irs-1040-inst-2025::sec::line-25a-form-s-w-2::b01", work: "box 2: 6,301.62" },
    ],
    "form-1040.line.25b": [
      3168,
      { cite: "irs-1040-inst-2025::sec::line-25b-form-s-1099::b01", work: "box 4: 3,168.00" },
    ],
    "form-1040.line.25c": [
      1779,
      {
        cite: "irs-1040-inst-2025::sec::line-25c-other-forms::b01",
        work: "box 4 of Form W-2G: 1,778.93, which is 24% of 7,412.20",
      },
    ],
    "form-1040.line.25d": [
      11_249,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "6,302 + 3,168 + 1,779 = 11,249" },
    ],
    "form-1040.line.26": [
      8000,
      { cite: "irs-1040-inst-2025::sec::line-26::b01", work: "4 x 2,000 = 8,000" },
    ],
    "form-1040.line.33": [
      19_249,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "11,249 + 8,000 = 19,249" },
    ],
    "form-1040.line.37": [
      1837,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "21,086 - 19,249 = 1,837" },
    ],
    "schedule-1.0.line.5": [41_101, { cite: PART_V, work: "Schedule E line 41" }],
    "schedule-1.0.line.8b": [
      7412,
      { cite: "irs-1040-inst-2025::sec::line-8b::b01", work: "box 1 of Form W-2G: 7,412.20" },
    ],
    "schedule-1.0.line.9": [7412, "tenforty", { cite: `${SCHEDULE_1}2`, work: "line 8b alone" }],
    "schedule-1.0.line.10": [
      48_513,
      "tenforty",
      { cite: `${SCHEDULE_1}2`, work: "41,101 + 7,412 = 48,513" },
    ],
    /*
     * The royalties. Line 4 is box 2 in full; what the operator held back is on
     * lines 16 and 19. The owner's share: net barrels x price, and so on for gas
     * and liquids. Texas takes 4.6% of the oil and 7.5% of the gas after the
     * deducts (Tax Code 202.052, 201.052), and the county taxes the interest.
     *
     * Percentage depletion, for each property: 15% (section 613A(c)(1); oil is far
     * over the $20 that would raise it for old wells) of the value at the well,
     * before gathering and processing (Reg. 1.613-3) and not less the taxes. At
     * most the property's own net income (100% for oil and gas), 20,566, 17,979 and
     * 1,928: each depletion is a sixth of it. All three, 6,640, at most 65% of the
     * taxable income without them (613A(d)(1)): (142,083 + 6,640) x 65% = 96,670.
     */
    "schedule-e.0.line.4_royalties_received_a": [
      23_362,
      { cite: `${ROYALTIES}2`, work: "box 2 of Brackenhall: 23,361.66" },
    ],
    "schedule-e.0.line.4_royalties_received_b": [
      19_671,
      { cite: `${ROYALTIES}2`, work: "box 2 of Sorrel Fork: 19,670.54" },
    ],
    "schedule-e.0.line.4_royalties_received_c": [
      2114,
      { cite: `${ROYALTIES}2`, work: "box 2 of Dunmere, the late one: 2,113.83" },
    ],
    "schedule-e.0.line.16_taxes_a": [
      1913,
      {
        cite: `${ROYALTIES}2`,
        work: "oil 304.53 bbl x 66.18 = 20,153.80 x 4.6% = 927.07; gas and liquids (789.33 + 2,418.53 - 882.63) x 7.5% = 174.39; county 811.27; in all 1,912.74",
      },
    ],
    "schedule-e.0.line.16_taxes_b": [
      1692,
      {
        cite: `${ROYALTIES}2`,
        work: "oil 277.69 bbl x 65.35 = 18,147.04 x 4.6% = 834.76; gas 789.38 Mcf x 1.93 = 1,523.50 x 7.5% = 114.26; county 742.55; in all 1,691.58",
      },
    ],
    "schedule-e.0.line.16_taxes_c": [
      186,
      {
        cite: `${ROYALTIES}2`,
        work: "oil 33.07 bbl x 63.92 = 2,113.83 x 4.6% = 97.24; county 88.64; in all 185.88",
      },
    ],
    "schedule-e.0.line.18_depreciation_or_depletion_a": [
      3372,
      { cite: DEPLETION, work: "(23,361.66 - 882.63) x 15% = 3,371.85" },
    ],
    "schedule-e.0.line.18_depreciation_or_depletion_b": [
      2951,
      { cite: DEPLETION, work: "19,670.54 x 15% = 2,950.58" },
    ],
    "schedule-e.0.line.18_depreciation_or_depletion_c": [
      317,
      { cite: DEPLETION, work: "2,113.83 x 15% = 317.07" },
    ],
    "schedule-e.0.line.19_other_a": [
      883,
      { cite: EXPENSES, work: "gathering and processing: 959.38 Mcf at the well x 0.92 = 882.63" },
    ],
    "schedule-e.0.line.20_total_expenses_a": [
      6168,
      { cite: `${PART_I}2`, work: "1,913 + 3,372 + 883 = 6,168" },
    ],
    "schedule-e.0.line.20_total_expenses_b": [
      4643,
      { cite: `${PART_I}2`, work: "1,692 + 2,951 = 4,643" },
    ],
    "schedule-e.0.line.20_total_expenses_c": [503, { cite: `${PART_I}2`, work: "186 + 317 = 503" }],
    "schedule-e.0.line.21_income_or_loss_a": [
      17_194,
      { cite: `${PART_I}2`, work: "23,362 - 6,168 = 17,194" },
    ],
    "schedule-e.0.line.21_income_or_loss_b": [
      15_028,
      { cite: `${PART_I}2`, work: "19,671 - 4,643 = 15,028" },
    ],
    "schedule-e.0.line.21_income_or_loss_c": [
      1611,
      { cite: `${PART_I}2`, work: "2,114 - 503 = 1,611" },
    ],
    /* The second page 1 holds the grass: 5,920 - (402 + 269 + 634) = 4,615. These totals count it. */
    "schedule-e.0.line.23a_total_rents": [5920, { cite: `${PART_I}2`, work: "640 acres x 9.25" }],
    "schedule-e.0.line.23b_total_royalties": [
      45_147,
      { cite: `${PART_I}2`, work: "23,362 + 19,671 + 2,114 = 45,147" },
    ],
    "schedule-e.0.line.23d_total_depreciation": [
      6640,
      { cite: `${PART_I}2`, work: "3,372 + 2,951 + 317 = 6,640" },
    ],
    "schedule-e.0.line.23e_total_expenses": [
      12_619,
      { cite: `${PART_I}2`, work: "6,168 + 4,643 + 503 + 1,305 = 12,619" },
    ],
    "schedule-e.0.line.24_income": [
      38_448,
      { cite: `${PART_I}2`, work: "17,194 + 15,028 + 1,611 + 4,615 = 38,448" },
    ],
    "schedule-e.0.line.26_total_income_or_loss": [
      38_448,
      { cite: `${PART_I}3`, work: "line 24 alone: nothing has a loss" },
    ],
    "schedule-e.1.line.40_net_farm_rental_income": [
      2653,
      { cite: PART_V, work: "Form 4835 line 32" },
    ],
    "schedule-e.1.line.41_total_income_or_loss": [
      41_101,
      { cite: PART_V, work: "38,448 + 2,653 = 41,101" },
    ],
    "schedule-e.1.line.42_farming_fishing_reconciliation": [
      3761,
      { cite: PART_V, work: "Form 4835 line 7: the crop share, before its costs" },
    ],
    "form-4835.0.line.1_income_from_production": [
      3761,
      { cite: `${FORM_4835}::b01`, work: "755.2 bushels x 4.98 = 3,760.90" },
    ],
    "form-4835.0.line.7_gross_farm_rental_income": [
      3761,
      { cite: `${FORM_4835}::b01`, work: "line 1 alone" },
    ],
    "form-4835.0.line.15_fertilizers_lime": [
      588,
      { cite: `${FORM_4835}i::b01`, work: "a third of the bill: 588.40" },
    ],
    "form-4835.0.line.18_insurance_other_than_health": [
      214,
      { cite: `${FORM_4835}i::b01`, work: "214.00" },
    ],
    "form-4835.0.line.27_taxes": [306, { cite: `${FORM_4835}i::b01`, work: "306.12" }],
    "form-4835.0.line.31_total_expenses": [
      1108,
      { cite: `${FORM_4835}i::b01`, work: "588 + 214 + 306 = 1,108" },
    ],
    "form-4835.0.line.32_net_farm_rental_income_loss": [
      2653,
      { cite: `${FORM_4835}i::b02`, work: "3,761 - 1,108 = 2,653" },
    ],
  },
};
