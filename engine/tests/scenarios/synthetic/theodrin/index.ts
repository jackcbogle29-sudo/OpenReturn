/*
 * A made-up single Californian (README.md) who sold a rental house at a gain,
 * with depreciation taken and losses carried from earlier years: Form 8582 and
 * FTB 3801 with an entire disposition. UNVERIFIED: no answer key; the expected
 * values are engine output checked by hand, so a failure means "the engine
 * changed".
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { theodrinDecisions } from "./decisions.js";
import { theodrinExpected } from "./expected.js";
import { THEODRIN_TAX_YEAR, THEODRIN_USER_ID, theodrinFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
const FORM_IDS = [
  "form-4797",
  "schedule-d",
  "form-8582",
  "schedule-e",
  "schedule-1",
  "form-8960",
  "schedule-2",
  "form-1040",
  "form-3801",
  "schedule-ca",
  "form-540",
];

export const theodrinScenario: Scenario = {
  name: "theodrin",
  description:
    "Single CA filer who sold a rental house (Form 1099-S) at a $344,000 gain with $100,000 of depreciation: the carried passive losses released on Form 8582 and on FTB 3801; Form 593 withholding.",
  verification: "unverified",
  taxYear: THEODRIN_TAX_YEAR,
  userId: THEODRIN_USER_ID,
  facts: theodrinFacts,
  decisions: theodrinDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: theodrinExpected(formId),
    goldenPdfPath: lockedGoldenPath("theodrin", formId),
  })),
};
