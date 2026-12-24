/* The lines of the key that do not match yet, by cause. The list only shrinks (Scenario.knownMismatches). */

import { SALES_ON_FORM_8949, knownMismatches } from "../../helpers/bench1040.js";

export const tb01KnownMismatches: Record<string, string> = {
  ...knownMismatches(SALES_ON_FORM_8949, [
    "form-8949.0.part1.totals_proceeds",
    "form-8949.0.part1.totals_cost_basis",
    "form-8949.0.part1.totals_gain_loss",
    "form-8949.1.part2.totals_proceeds",
    "form-8949.1.part2.totals_cost_basis",
    "form-8949.1.part2.totals_gain_loss",
    "schedule-d.0.line.1a_proceeds",
    "schedule-d.0.line.1a_cost",
    "schedule-d.0.line.1a_gain_loss",
    "schedule-d.0.line.1b_proceeds",
    "schedule-d.0.line.1b_cost",
    "schedule-d.0.line.1b_gain_loss",
    "schedule-d.0.line.8a_proceeds",
    "schedule-d.0.line.8a_cost",
    "schedule-d.0.line.8a_gain_loss",
    "schedule-d.0.line.8b_proceeds",
    "schedule-d.0.line.8b_cost",
    "schedule-d.0.line.8b_gain_loss",
  ]),
};
