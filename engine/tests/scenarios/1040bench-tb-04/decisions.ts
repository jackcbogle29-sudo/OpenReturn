/* Answers of 1040Bench tb-04: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { benchDecisions, noForeignAccounts, noOpportunityFund } from "../../helpers/bench1040.js";

export const tb04Decisions: AIDecisionRow[] = benchDecisions("single", [
  noOpportunityFund,
  ...noForeignAccounts,
]);
