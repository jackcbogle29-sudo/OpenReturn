/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import { knownMismatches } from "../../helpers/bench1040.js";

const NO_FORM_8995 =
  "A QBI loss carryforward with no other QBI item files no Form 8995 in the engine. Lines 11 to 14 also wait for the K-1s.";

const K1_BOX_10 =
  "S corporation K-1 box 10 codes B (Form 4684) and C (Form 6781) have no route in the engine; every total after Schedule E line 41 waits for them.";

export const tb02KnownMismatches: Record<string, string> = {
  ...knownMismatches(NO_FORM_8995, [
    "form-8995.0.line.3",
    "form-8995.0.line.11",
    "form-8995.0.line.12",
    "form-8995.0.line.13",
    "form-8995.0.line.14",
    "form-8995.0.line.16",
  ]),
  ...knownMismatches(K1_BOX_10, [
    "form-6781.0.line.1_row1_col_c",
    "form-6781.0.line.2_total_col_c",
    "form-6781.0.line.3_net_gain_or_loss",
    "form-6781.0.line.5_combine_lines_3_and_4",
    "form-6781.0.line.7_combine_lines_5_and_6",
    "form-6781.0.line.8_short_term_capital_gain_loss",
    "form-6781.0.line.9_long_term_capital_gain_loss",
    "form-4684.1.line.34_row1_col_c_gain",
    "form-4684.1.line.36_total_gains",
    "form-4684.1.line.39_net_long_term_gain",
    "form-4797.0.line.3_gain_form_4684",
    "form-4797.0.line.7_net_section_1231_gain_loss",
    "schedule-d.0.line.4_short_term_gain_other_forms",
    "schedule-d.0.line.7_net_short_term_gain_loss",
    "schedule-d.0.line.11_long_term_gain_other_forms",
    "schedule-d.0.line.15_net_long_term_gain_loss",
    "schedule-d.1.line.16_combined_gain_loss",
    "schedule-1.0.line.5",
    "schedule-1.0.line.10",
    "schedule-1-a.0.line.1_agi_form_1040",
    "schedule-1-a.0.line.3_modified_agi",
    "schedule-1-a.1.line.31_magi_from_line_3",
    "schedule-1-a.1.line.35_senior_amount_per_person",
    "schedule-1-a.1.line.36a_senior_deduction_you",
    "schedule-1-a.1.line.37_enhanced_senior_deduction",
    "schedule-1-a.1.line.38_total_additional_deductions",
    "form-1040.line.7a",
    "form-1040.line.8",
    "form-1040.line.9",
    "form-1040.line.11a",
    "form-1040.line.11b",
    "form-1040.line.13b",
    "form-1040.line.14",
    "form-1040.line.15",
    "form-1040.line.16",
    "form-1040.line.18",
    "form-1040.line.22",
    "form-1040.line.24",
    "form-1040.line.33",
    "form-1040.line.34",
    "form-1040.line.35a",
  ]),
};
