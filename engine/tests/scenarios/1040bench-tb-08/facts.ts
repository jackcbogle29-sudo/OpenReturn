/* Source: 1040Bench tb-08 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  EDUCATOR_EXPENSE_KEYS,
  MORTGAGE_KEYS,
  STATE_REFUND_KEYS,
  makeDependentFactKey,
  makeGovernmentPaymentsFactKey,
  makeInterestFactKey,
  makeW2FactKey,
  type DependentFactValue,
  type GovernmentPaymentsFactValue,
  type InterestFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  estimatedPaymentFacts,
  fact,
  rentalFacts,
  spouseFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const HOME_1098 = "docs/PawtuxetValleySavings_1098_home.pdf";

const taxpayer = {
  firstName: "SAMUEL",
  middleInitial: "T",
  lastName: "PETRAKIS-MOREAU",
  ssn: "900-00-3349",
  address: { line1: "58 FAIRVIEW AVE", city: "CRANSTON", state: "RI", zip: "02905" },
};
const spouse = { firstName: "INES", lastName: "PETRAKIS-MOREAU", ssn: "900-00-3350" };

const son: DependentFactValue = {
  firstName: "LEO",
  lastName: "PETRAKIS-MOREAU",
  ssn: "900-00-3351",
  relationship: "Son",
  dob: "06/15/2017",
  monthsLivedWithYou: 12,
  livedInUs: true,
  usCitizenOrResident: true,
};

const w2: W2FactValue = {
  owner: "taxpayer",
  employerName: "BLACKSTONE VALLEY CHARTER ACADEMY",
  employerEin: "00-0558920",
  employerAddress: { line1: "10 MAIN ST", city: "PAWTUCKET", state: "RI", zip: "02860" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box12: [{ code: "DD", amount: 18240 }],
  box14: [{ label: "RI TDI", amount: 660 }],
  box15: "RI",
  box16: 60000,
  box17: 2460,
};

const interest: InterestFactValue = {
  payerName: "NARRAGANSETT MUTUAL SAVINGS",
  payerTin: "00-0337652",
  box1: 450,
};

const stateRefund: GovernmentPaymentsFactValue = {
  payerName: "RHODE ISLAND DIVISION OF TAXATION",
  payerTin: "00-0600001",
  box2: 412,
  box3: "2024",
  box10a: "RI",
};

export const tb08Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  ...spouseFacts(spouse, "04/02/1986"),
  fact("dependents", makeDependentFactKey("leo"), son, NOTE),
  fact("wages", makeW2FactKey("blackstone"), w2, "docs/BlackstoneValleyCharter_W2_2025.pdf"),
  fact(
    "investment_income",
    makeInterestFactKey("narragansett"),
    interest,
    "docs/NarragansettMutual_1099INT_2025.pdf",
  ),
  fact(
    "other",
    makeGovernmentPaymentsFactKey("rhode-island", "refund"),
    stateRefund,
    "docs/RI_1099G_2025.pdf",
  ),
  fact("other", STATE_REFUND_KEYS.deductedIncomeTaxes2024, false, NOTE),
  fact("other", EDUCATOR_EXPENSE_KEYS.taxpayer, 300, NOTE),
  fact("mortgage", MORTGAGE_KEYS.interestForm1098, 9812.44, `${HOME_1098} (box 1).`),
  fact("mortgage", MORTGAGE_KEYS.outstandingPrincipalForm1098, 247115.03, `${HOME_1098} (box 2).`),
  fact("mortgage", MORTGAGE_KEYS.originationDateForm1098, "09/30/2016", `${HOME_1098} (box 3).`),
  fact("state_local_tax", "state_local_tax.real_estate", 5214, `${HOME_1098} (box 10).`),
  ...rentalFacts(
    "88-bullocks-point-ave",
    { street: "88 BULLOCKS POINT AVE", city: "EAST PROVIDENCE", state: "RI", zip: "02915" },
    "docs/OceanStateHomeLoans_1098_rental.pdf",
  ),
  ...estimatedPaymentFacts,
];
