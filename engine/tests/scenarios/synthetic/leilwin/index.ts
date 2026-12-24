/*
 * Made-up taxpayer (README.md): shares from an employee stock purchase plan,
 * sold with and without the holding period (Form 3922). The main lines are worked
 * by hand in the README; the rest of the expected values are locked engine output.
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { leilwinDecisions } from "./decisions.js";
import { leilwinExpected } from "./expected.js";
import { LEILWIN_TAX_YEAR, LEILWIN_USER_ID, leilwinFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
const FORM_IDS = ["form-8949", "schedule-d", "schedule-1", "form-1040", "schedule-ca", "form-540"];

export const leilwinScenario: Scenario = {
  name: "leilwin",
  description:
    "Single CA filer: a W-2, three purchases through an employee stock purchase plan (Form 3922) and two sales. The March sale's income is in the W-2, the September sale's is not (Schedule 1 line 8k), and code B corrects both bases.",
  taxYear: LEILWIN_TAX_YEAR,
  userId: LEILWIN_USER_ID,
  verification: "unverified",
  facts: leilwinFacts,
  decisions: leilwinDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: leilwinExpected(formId),
    goldenPdfPath: lockedGoldenPath("leilwin", formId),
  })),
};
