/* Source: 1040Bench tb-07 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  DEPENDENT_CARE_KEYS,
  STUDENT_LOAN_KEYS,
  makeDependentCareProviderFactKey,
  makeDependentCareQualifyingPersonFactKey,
  makeDependentFactKey,
  makeInterestFactKey,
  makeStudentLoanInterestFactKey,
  makeW2FactKey,
  type DependentCareProviderFactValue,
  type DependentCareQualifyingPersonFactValue,
  type DependentFactValue,
  type InterestFactValue,
  type StudentLoanInterestFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { NOTE, W2_BOXES_1_TO_6, fact, taxpayerFacts } from "../../helpers/bench1040.js";

const LITTLE_ACORNS = "docs/LittleAcorns_2025_statement.pdf";

const taxpayer = {
  firstName: "SIMONE",
  middleInitial: "N",
  lastName: "ADEYEMI-CLARKE",
  ssn: "900-00-9921",
  address: { line1: "412 SYCAMORE PL", city: "DECATUR", state: "GA", zip: "30030" },
};

const son: DependentFactValue = {
  firstName: "MALIK",
  lastName: "ADEYEMI-CLARKE",
  ssn: "900-00-9922",
  relationship: "Son",
  dob: "06/15/2017",
  monthsLivedWithYou: 12,
  livedInUs: true,
  usCitizenOrResident: true,
};

const w2: W2FactValue = {
  employerName: "PONCE ANALYTICS GROUP INC",
  employerEin: "00-0503348",
  employerAddress: {
    line1: "675 PONCE DE LEON AVE NE",
    city: "ATLANTA",
    state: "GA",
    zip: "30308",
  },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "GA",
  box16: 60000,
  box17: 2700,
};

/* The corrected form, which replaces the first one ($540). */
const savings: InterestFactValue = {
  payerName: "PEACHTREE COMMUNITY BANK",
  payerTin: "00-0171420",
  box1: 450,
};
const treasuryBills: InterestFactValue = {
  payerName: "MAGNOLIA SECURITIES LLC",
  payerTin: "00-0634401",
  box3: 700,
};
const municipalBond: InterestFactValue = {
  payerName: "BROOKHAVEN TRUST COMPANY",
  payerTin: "00-0728806",
  box8: 700,
};

/* The $150 registration fee was billed and not paid in 2025. */
const careProvider: DependentCareProviderFactValue = {
  name: "Little Acorns Learning Center",
  address: { line1: "88 W HOWARD AVE", city: "DECATUR", state: "GA", zip: "30030" },
  tin: "00-0631190",
  taxExempt: false,
  householdEmployee: false,
  amountPaid: 2000,
  providerType: "organization",
};
const careOfMalik: DependentCareQualifyingPersonFactValue = {
  dependentSlug: "malik",
  expensesPaid: 2000,
  unableToCareForSelf: false,
};

const studentLoan: StudentLoanInterestFactValue = {
  lenderName: "KEYSTONE EDUCATION LOAN SERVICING",
  box1: 1400,
  box2: false,
};

const interest = (account: string, value: InterestFactValue, file: string) =>
  fact("investment_income", makeInterestFactKey(account), value, `docs/${file}`);

export const tb07Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("dependents", makeDependentFactKey("malik"), son, NOTE),
  fact("wages", makeW2FactKey("ponce-analytics"), w2, "docs/PonceAnalytics_W2_2025.pdf"),
  interest("peachtree", savings, "PeachtreeCommunityBank_1099INT_2025_CORRECTED.pdf"),
  interest("magnolia", treasuryBills, "MagnoliaSecurities_1099INT_2025.pdf"),
  interest("brookhaven", municipalBond, "BrookhavenTrust_1099INT_2025.pdf"),
  fact(
    "dependents",
    makeDependentCareProviderFactKey("little-acorns"),
    careProvider,
    LITTLE_ACORNS,
  ),
  fact("dependents", makeDependentCareQualifyingPersonFactKey("malik"), careOfMalik, LITTLE_ACORNS),
  fact("dependents", DEPENDENT_CARE_KEYS.priorYearExpensesPaid, 0, LITTLE_ACORNS),
  fact(
    "education",
    makeStudentLoanInterestFactKey("keystone"),
    studentLoan,
    "docs/1098E_KeystoneEducation_2025.pdf",
  ),
  fact("education", STUDENT_LOAN_KEYS.claimedAsDependent, false, NOTE),
];
