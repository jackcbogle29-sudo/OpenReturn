/*
 * A made-up single filer in California (README.md): four Forms 1099-OID (an
 * inflation-protected Treasury note bought at a premium, a corporate note with
 * acquisition premium, another state's zero coupon bond, a bank CD closed early)
 * beside a Form 1099-INT. UNVERIFIED: no answer key; the main lines are worked by
 * hand in the README, the others are engine output.
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { tyleeDecisions } from "./decisions.js";
import { tyleeExpected } from "./expected.js";
import { TYLEE_TAX_YEAR, TYLEE_USER_ID, tyleeFacts } from "./facts.js";

const FORM_IDS = [
  "form-1040",
  "schedule-1",
  "schedule-2",
  "schedule-b",
  "form-8959",
  "form-8960",
  "form-540",
  "schedule-ca",
];

export const tyleeScenario: Scenario = {
  name: "tylee",
  description:
    "Single CA filer with Forms 1099-OID: an inflation-protected Treasury note bought at a premium, a corporate note with acquisition premium, a New York zero coupon bond, a CD closed early → Schedule B's OID and ABP Adjustments, Schedule CA line 2 columns B and C, Form 8960.",
  verification: "unverified",
  taxYear: TYLEE_TAX_YEAR,
  userId: TYLEE_USER_ID,
  facts: tyleeFacts,
  decisions: tyleeDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: tyleeExpected(formId),
    goldenPdfPath: lockedGoldenPath("tylee", formId),
  })),
};
