/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  knownMismatches,
} from "../../helpers/bench1040.js";

const SECTION_751B =
  "Partnership K-1 box 11 code L (Form 4797 line 10) has no route in the engine.";

const SCHEDULE_E =
  "S corporation K-1 box 2 and partnership K-1 box 11 code L and box 20 code A have no route in the engine, and it fills four rows of Schedule E line 28 at most; every total after line 41 waits for them.";

export const tb11KnownMismatches: Record<string, string> = {
  ...knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
  ...knownMismatches(SECTION_751B, [
    "form-4797.0.line.10_row1_col_g",
    "form-4797.0.line.17_ordinary_gain_loss_total",
    "form-4797.0.line.18b_redetermined_ordinary_gain_loss",
    "schedule-1.0.line.4",
  ]),
  ...knownMismatches(SCHEDULE_E, [
    "schedule-e.1.line.28_row_a_col_h_passive_income",
    "schedule-e.1.line.28_row_c_col_k_nonpassive_income",
    "schedule-e.1.line.28_row_d_col_h_passive_income",
    "schedule-e.1.line.29a_totals_col_h",
    "schedule-e.1.line.29a_totals_col_k",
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
    "form-1040.line.37",
  ]),
};
