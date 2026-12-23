import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the three documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold, and a refund. No Schedule B
   * (interest of $1,500 or less), no Schedule 1 to 3 (wages and interest only).
   * Form 540: a full-year resident over the threshold. No Schedule CA: "If there
   * are no differences between your federal and California income or deductions,
   * do not file" it (2025 Form 540 booklet, line 14). No form FTB 3853: covered
   * all year.
   */
  files: ["form-1040", "form-540"],
  lines: {
    "form-1040.line.1a": [
      64_008,
      { cite: "irs-1040-inst-2025::sec::line-1a::b01", work: "28,378.09 + 35,630.00 = 64,008.09" },
    ],
    "form-1040.line.1z": [
      64_008,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      459,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "459.36, one Form 1099-INT" },
    ],
    "form-1040.line.9": [64_467, "taxcalc", "tenforty"], // 64,008 + 459
    "form-1040.line.11a": [64_467, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [64_467, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [15_750, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      15_750,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [48_717, "taxcalc", "tenforty", "policyengine"], // 64,467 - 15,750
    "form-1040.line.16": [
      5634,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::assemble-your::b41",
        work: "Tax Table, 48,700 to 48,750, single: 5,634",
      },
    ],
    "form-1040.line.18": [5634, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.22": [5634, "taxcalc", "tenforty"],
    "form-1040.line.24": [5634, "taxcalc", "tenforty"],
    "form-1040.line.25a": [
      6018,
      {
        cite: "irs-1040-inst-2025::sec::line-25a-form-s-w-2::b01",
        work: "2,695.28 + 3,323.04 = 6,018.32",
      },
    ],
    "form-1040.line.25d": [
      6018,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.33": [
      6018,
      "tenforty",
      {
        cite: `${FORM_1040}2::b02`,
        work: "line 25d alone: the income is over the limit of the EIC",
      },
    ],
    "form-1040.line.34": [
      384,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "6,018 - 5,634 = 384" },
    ],
    "form-1040.line.35a": [384, { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" }],
    "form-540.line.7_personal_exemption_count": [
      1,
      { cite: `${FORM_540}1::b02`, work: "box 1 (single): 1" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "1 x 153 = 153" },
    ],
    "form-540.line.11_total_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "line 7 alone" },
    ],
    "form-540.line.12_state_wages": [
      64_008,
      {
        cite: "ca-540-inst-2025::sec::line-12-state-wages::b01",
        work: "box 16: 28,378.09 + 35,630.00 = 64,008.09",
      },
    ],
    "form-540.line.13_federal_agi": [64_467, "tenforty", "policyengine"],
    "form-540.line.15_ca_agi_before_additions": [
      64_467,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "64,467 - 0 = 64,467" },
    ],
    "form-540.line.17_ca_agi": [64_467, "tenforty", "policyengine"],
    "form-540.line.18_deductions": [5706, "tenforty", "policyengine"],
    "form-540.line.19_taxable_income": [58_761, "tenforty", "policyengine"], // 64,467 - 5,706
    "form-540.line.31_tax_amount": [
      2088,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::if-your-taxable-3::b06",
        work: "Tax Table, 58,751 to 58,850, single: 2,088",
      },
    ],
    "form-540.line.32_exemption_credits": [153, "tenforty", "policyengine"],
    "form-540.line.33_tax_after_exemption_credits": [1935, "tenforty", "policyengine"], // 2,088 - 153
    "form-540.line.35_total_tax_after_credits": [1935, "tenforty", "policyengine"],
    /* No renter's credit: the California AGI is over $53,994. */
    "form-540.line.48_tax_after_credits": [1935, "tenforty", "policyengine"],
    "form-540.line.64_total_tax": [1935, "tenforty", "policyengine"],
    "form-540.line.71_ca_income_tax_withheld": [
      2291,
      {
        cite: "ca-540-inst-2025::sec::line-71-california-income-tax-withheld::b01",
        work: "box 17: 1,010.78 + 1,280.30 = 2,291.08",
      },
    ],
    "form-540.line.78_total_payments": [
      2291,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "line 71 alone: SDI is no payment and has no excess" },
    ],
    "form-540.line.93_payments_balance": [
      2291,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "2,291 - 0 of use tax = 2,291" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      2291,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "2,291 - 0: covered all year = 2,291" },
    ],
    "form-540.line.97_overpaid_tax": [
      356,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "2,291 - 1,935 = 356" },
    ],
    "form-540.line.99_overpaid_tax_available": [
      356,
      "tenforty",
      { cite: `${FORM_540}4::b01`, work: "nothing applied to 2026" },
    ],
    "form-540.line.115_refund_or_no_amount_due": [
      356,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "all of line 99 is refunded" },
    ],
  },
};
