/*
 * A made-up couple in Texas (README.md) with eight Schedules K-1: five investment
 * partnerships, one with a Schedule K-3 and one with a passive loss, two publicly
 * traded partnerships, and a trust in its last year. Federal only.
 * UNVERIFIED: no answer key. The main lines are worked by hand (README.md); the
 * rest is locked engine output, so a failure there means "the engine changed".
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { melindhraDecisions } from "./decisions.js";
import { melindhraExpected } from "./expected.js";
import { MELINDHRA_TAX_YEAR, MELINDHRA_USER_ID, melindhraFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
export const FORM_IDS = [
  "schedule-b",
  "schedule-d",
  "form-8582",
  "schedule-e",
  "schedule-1",
  "form-8995-a",
  "form-1116",
  "schedule-3",
  "form-8959",
  "form-8960",
  "schedule-2",
  "form-1040",
];

export const melindhraScenario: Scenario = {
  name: "melindhra",
  description:
    "TX MFJ, two W-2s, eight K-1s: five limited partnerships (a passive loss held back in part on Form 8582, a second copy of Schedule E page 2, Schedule K-3 interest from Canada on Form 1116), two publicly traded partnerships (a loss held back, a gain that is nonpassive), and a trust's last year (excess deductions, capital loss carryovers, estimated tax and backup withholding).",
  verification: "unverified",
  taxYear: MELINDHRA_TAX_YEAR,
  userId: MELINDHRA_USER_ID,
  facts: melindhraFacts,
  decisions: melindhraDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: melindhraExpected(formId),
    goldenPdfPath: lockedGoldenPath("melindhra", formId),
  })),
};
