/* Answers of 1040Bench tb-02: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { benchDecisions, dec, noOpportunityFund } from "../../helpers/bench1040.js";

export const tb02Decisions: AIDecisionRow[] = benchDecisions("single", [
  dec("decisions.scope.must_file_8582", false, "No loss from the royalty or the K-1s."),
  noOpportunityFund,
]);
