/* Answers of 1040Bench tb-01: docs/note.txt. The shared ones are in benchDecisions. */

import { makeForm8949BoxDecisionKey } from "../../../src/facts/index.js";
import type { AIDecisionRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  benchDecisions,
  dec,
  noForeignAccounts,
  noOpportunityFund,
} from "../../helpers/bench1040.js";

export const tb01Decisions: AIDecisionRow[] = benchDecisions("single", [
  dec("decisions.scope.has_digital_assets", true, NOTE),
  dec(
    makeForm8949BoxDecisionKey("mrdn"),
    "partII.boxK",
    "Form 1099-DA, basis not reported; held since 2022.",
  ),
  noOpportunityFund,
  ...noForeignAccounts,
]);
