/*
 * A made-up single filer in Texas (README.md): a surgeon who is a limited
 * partner in a commodity fund that trades for its partners' account and does no
 * work in it. The Schedule K-1 (Form 1065) reaches Schedules B, D and E, Form
 * 6781 (box 11 code C), Form 4952 (box 13 code H, box 20 codes A and B) and
 * Form 8960; Form 4952 line 8 goes on Schedule E, not Schedule A. Federal only.
 * UNVERIFIED: no answer key. The main lines are worked by hand (README.md); the
 * rest is locked engine output, so a failure there means "the engine changed".
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { rymaDecisions } from "./decisions.js";
import { rymaExpected } from "./expected.js";
import { RYMA_TAX_YEAR, RYMA_USER_ID, rymaFacts } from "./facts.js";

/* Every form the engine files for these facts, upstreams first. */
export const FORM_IDS = [
  "schedule-b",
  "form-6781",
  "schedule-d",
  "form-4952",
  "schedule-e",
  "schedule-1",
  "form-8959",
  "form-8960",
  "schedule-2",
  "form-1040",
];

export const rymaScenario: Scenario = {
  name: "ryma",
  description:
    "Single TX surgeon, limited partner in a trading fund: K-1 (Form 1065) box 11 code C on Form 6781, box 13 code H through Form 4952 to Schedule E column (i), box 20 codes A and B, box 13 code AE, and Form 8960 on a trading business.",
  verification: "unverified",
  taxYear: RYMA_TAX_YEAR,
  userId: RYMA_USER_ID,
  facts: rymaFacts,
  decisions: rymaDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: rymaExpected(formId),
    goldenPdfPath: lockedGoldenPath("ryma", formId),
  })),
};
