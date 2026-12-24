/* Answers of 1040Bench tb-11: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { benchDecisions, noOpportunityFund } from "../../helpers/bench1040.js";

export const tb11Decisions: AIDecisionRow[] = benchDecisions("single", [noOpportunityFund]);
