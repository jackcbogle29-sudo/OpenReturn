/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import { knownMismatches } from "../../helpers/bench1040.js";

const SECTION_1256 =
  "Partnership K-1 box 11 code C (Form 6781) has no route in the engine; Schedule D has only the other two gains.";

const CANCELED_DEBT = "Partnership K-1 box 11 code E (canceled debt) has no route in the engine.";

const SCHEDULE_E =
  "A K-1 with box 11 code C or E stops its Schedule E line 28 row; every total after line 41 waits for it.";

export const tb09KnownMismatches: Record<string, string> = {
  ...knownMismatches(SECTION_1256, [
    "form-6781.0.line.1_row1_col_c",
    "form-6781.0.line.2_total_col_c",
    "form-6781.0.line.3_net_gain_or_loss",
    "form-6781.0.line.5_combine_lines_3_and_4",
    "form-6781.0.line.7_combine_lines_5_and_6",
    "form-6781.0.line.8_short_term_capital_gain_loss",
    "form-6781.0.line.9_long_term_capital_gain_loss",
    "schedule-d.0.line.4_short_term_gain_other_forms",
    "schedule-d.0.line.7_net_short_term_gain_loss",
    "schedule-d.0.line.11_long_term_gain_other_forms",
    "schedule-d.0.line.15_net_long_term_gain_loss",
    "schedule-d.1.line.16_combined_gain_loss",
    "form-1040.line.7a",
  ]),
  ...knownMismatches(CANCELED_DEBT, ["schedule-1.0.line.8c", "schedule-1.0.line.9"]),
  ...knownMismatches(SCHEDULE_E, [
    "schedule-e.1.line.28_row_c_col_h_passive_income",
    "schedule-e.1.line.28_row_d_col_h_passive_income",
    "schedule-e.1.line.29a_totals_col_h",
    "schedule-e.1.line.30_add_income_columns",
    "schedule-e.1.line.32_total_partnership_s_corp_income",
    "schedule-e.1.line.41_total_income_or_loss",
    "schedule-1.0.line.5",
    "schedule-1.0.line.10",
    "form-1040.line.8",
    "form-1040.line.9",
    "form-1040.line.11a",
    "form-1040.line.11b",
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
