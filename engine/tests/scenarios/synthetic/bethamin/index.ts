/*
 * A made-up couple in San Diego (README.md) with four Schedules K-1, federal
 * and California: an LLC's rental loss, a passive S corporation, a municipal
 * bond fund and a publicly traded partnership. FTB 3801 takes the first two in
 * California amounts; the fourth is its own pool.
 * UNVERIFIED: no answer key. The main lines are worked by hand (README.md); the
 * rest is locked engine output, so a failure there means "the engine changed".
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { bethaminDecisions } from "./decisions.js";
import { bethaminExpected } from "./expected.js";
import { BETHAMIN_TAX_YEAR, BETHAMIN_USER_ID, bethaminFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
export const FORM_IDS = [
  "form-7203",
  "form-8582",
  "schedule-e",
  "schedule-1",
  "form-8995",
  "form-8959",
  "form-8960",
  "schedule-2",
  "form-1040",
  "form-3801",
  "schedule-ca",
  "form-540",
];

export const bethaminScenario: Scenario = {
  name: "bethamin",
  description:
    "CA MFJ, two W-2s, four K-1s with their California K-1s: an LLC rental loss and a passive S corporation on Form 8582 and FTB 3801 with different California amounts and carryovers, a municipal bond fund's Treasury and other-state interest on Schedule CA line 2, a publicly traded partnership in its own pool, Form 7203, Form 8995, Form 8960.",
  verification: "unverified",
  taxYear: BETHAMIN_TAX_YEAR,
  userId: BETHAMIN_USER_ID,
  facts: bethaminFacts,
  decisions: bethaminDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: bethaminExpected(formId),
    goldenPdfPath: lockedGoldenPath("bethamin", formId),
  })),
};
