/* Answers of 1040Bench tb-14: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { benchDecisions, dec } from "../../helpers/bench1040.js";

export const tb14Decisions: AIDecisionRow[] = benchDecisions("single", [
  dec("decisions.scope.must_file_schedule_1_a", false, "The note declines the deduction for tips."),
]);
