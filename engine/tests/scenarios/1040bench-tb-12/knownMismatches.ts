/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import { knownMismatches } from "../../helpers/bench1040.js";

const SECTION_1231 = "S corporation K-1 box 9 (Form 4797 line 2) has no route in the engine.";

const INVESTMENT_INCOME =
  "S corporation K-1 box 17 code A repeats the interest or the dividends; it has no route in the engine, and it stops boxes 4, 5a and 5b.";

const SCHEDULE_E =
  "S corporation K-1 box 2 has no route in the engine, and it fills four rows of Schedule E line 28 at most (five K-1s here); every total after line 41 waits for it.";

export const tb12KnownMismatches: Record<string, string> = {
  ...knownMismatches(SECTION_1231, [
    "form-4797.0.line.2_row1_col_g",
    "form-4797.0.line.7_net_section_1231_gain_loss",
    "schedule-d.0.line.11_long_term_gain_other_forms",
    "schedule-d.0.line.15_net_long_term_gain_loss",
    "schedule-d.1.line.16_combined_gain_loss",
    "form-1040.line.7a",
  ]),
  ...knownMismatches(INVESTMENT_INCOME, [
    "form-1040.line.2b",
    "form-1040.line.3a",
    "form-1040.line.3b",
  ]),
  ...knownMismatches(SCHEDULE_E, [
    "schedule-e.1.line.28_row_a_col_h_passive_income",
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
