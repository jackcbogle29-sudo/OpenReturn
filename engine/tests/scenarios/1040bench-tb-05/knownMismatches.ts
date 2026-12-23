/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  knownMismatches,
} from "../../helpers/bench1040.js";

const K1_ROYALTIES =
  "S corporation K-1 box 6 (royalties) and box 17 code A have no route in the engine; every total after Schedule E line 41 waits for them.";

export const tb05KnownMismatches: Record<string, string> = {
  ...knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
  ...knownMismatches(K1_ROYALTIES, [
    "schedule-e.0.line.4_royalties_received_a",
    "schedule-e.0.line.21_income_or_loss_a",
    "schedule-e.0.line.23b_total_royalties",
    "schedule-e.0.line.24_income",
    "schedule-e.0.line.26_total_income_or_loss",
    "schedule-e.1.line.28_row_a_col_k_nonpassive_income",
    "schedule-e.1.line.29a_totals_col_k",
    "schedule-e.1.line.30_add_income_columns",
    "schedule-e.1.line.32_total_partnership_s_corp_income",
    "schedule-e.1.line.41_total_income_or_loss",
    "schedule-a.0.line.2_agi_from_1040",
    "schedule-a.0.line.3_agi_multiplied",
    "schedule-a.0.line.4_net_medical_dental",
    "schedule-a.0.line.5e_salt_cap",
    "schedule-a.0.line.7_total_taxes",
    "schedule-a.0.line.17_total_itemized_deductions",
    "schedule-1.0.line.5",
    "schedule-1.0.line.10",
    "form-1040.line.8",
    "form-1040.line.9",
    "form-1040.line.11a",
    "form-1040.line.11b",
    "form-1040.line.12e",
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
