/* Answers of 1040Bench tb-06: docs/note.txt. The shared ones are in benchDecisions. */

import type { AIDecisionRow } from "../../../src/facts/rows.js";
import { benchDecisions } from "../../helpers/bench1040.js";

export const tb06Decisions: AIDecisionRow[] = benchDecisions("married_filing_jointly");
