/*
 * A made-up single filer in California (README.md): a Treasury STRIPS bought from
 * another holder, whose Form 1099-OID prints more OID than the filer reports, and
 * a CD. Schedule B files only for the OID Adjustment. UNVERIFIED: no answer key;
 * the main lines are worked by hand in the README, the others are engine output.
 */

import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { hopwilDecisions } from "./decisions.js";
import { hopwilExpected } from "./expected.js";
import { HOPWIL_TAX_YEAR, HOPWIL_USER_ID, hopwilFacts } from "./facts.js";

const FORM_IDS = ["form-1040", "schedule-b", "form-540", "schedule-ca"];

export const hopwilScenario: Scenario = {
  name: "hopwil",
  description:
    "Single CA filer with a Treasury STRIPS bought from another holder: the OID reported is less than Form 1099-OID prints → Schedule B files below $1,500 for the OID Adjustment, and Schedule CA line 2 column B takes the reported amount.",
  verification: "unverified",
  taxYear: HOPWIL_TAX_YEAR,
  userId: HOPWIL_USER_ID,
  facts: hopwilFacts,
  decisions: hopwilDecisions,
  forms: FORM_IDS.map((formId) => ({
    formId,
    expected: hopwilExpected(formId),
    goldenPdfPath: lockedGoldenPath("hopwil", formId),
  })),
};
