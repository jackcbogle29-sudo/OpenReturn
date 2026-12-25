/*
 * A made-up married couple in California (README.md): the sale of their main
 * home, with a gain over the $500,000 exclusion and depreciation of a home
 * office, and of her half of an inherited lot, whose Form 1099-S shows the
 * whole price. They itemize: the buyer's part of the property tax comes off
 * Schedule A. UNVERIFIED: no answer key; the expected values are engine output
 * checked by hand, so a failure means "the engine changed".
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { aliviaDecisions } from "./decisions.js";
import { aliviaExpected } from "./expected.js";
import { ALIVIA_TAX_YEAR, ALIVIA_USER_ID, aliviaFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
const FORM_IDS = [
  "form-8949",
  "schedule-d",
  "schedule-a",
  "form-8959",
  "form-8960",
  "schedule-2",
  "form-1040",
  "schedule-ca",
  "form-540",
];

export const aliviaScenario: Scenario = {
  name: "alivia",
  description:
    "MFJ CA couple with two Forms 1099-S: a main home with a $623,000 gain, $500,000 excluded and home office depreciation on Schedule D line 19; her half of an inherited lot, with code N for the rest; box 6 off Schedule A line 5b; Form 593 withholding.",
  verification: "unverified",
  taxYear: ALIVIA_TAX_YEAR,
  userId: ALIVIA_USER_ID,
  facts: aliviaFacts,
  decisions: aliviaDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: aliviaExpected(formId),
    goldenPdfPath: lockedGoldenPath("alivia", formId),
  })),
};
