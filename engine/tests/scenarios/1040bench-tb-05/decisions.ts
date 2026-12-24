/* Answers of 1040Bench tb-05: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { NOTE, benchDecisions, dec, noOpportunityFund } from "../../helpers/bench1040.js";

export const tb05Decisions: AIDecisionRow[] = benchDecisions("single", [
  dec("decisions.scope.must_file_schedule_a", true, NOTE),
  dec("decisions.itemize_vs_standard", "itemized", NOTE),
  noOpportunityFund,
]);
