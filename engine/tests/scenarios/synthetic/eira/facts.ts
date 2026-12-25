/* Synthetic 2025 family. All amounts and identifiers made up. */
import {
  makeDependentFactKey,
  makeEducationCreditStudentFactKey,
  makeForm1098TFactKey,
  makeW2FactKey,
  type EducationCreditStudentFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";

export const userId = "eira-integration";
export const fact = (
  category: string,
  key: string,
  value: unknown,
  sourceNote = "Eira's answers",
): TaxFactRow => ({
  id: "f-" + key,
  userId,
  taxYear: 2025,
  category,
  key,
  value,
  sourceNote,
  createdAt: "2026-02-11T00:00:00Z",
});
const id = (suffix: string, value: string) => fact("identity", "identity." + suffix, value);
const college = makeForm1098TFactKey("example", "eri");
export const creditKey = makeEducationCreditStudentFactKey("eri");
export const credit: EducationCreditStudentFactValue = {
  studentName: "Eri Example",
  studentSsn: "666-00-0529",
  institutions: [{ form1098TKey: college, received2024Form1098TBox7: false }],
  aocClaimedFourPriorYears: false,
  enrolledHalfTimeInProgram: true,
  completedFirstFourYears: false,
  felonyDrugConviction: false,
  academicPeriods: [{ description: "Fall 2025", tuitionAndFeesPaid: 10000, taxFreeAssistance: 0 }],
};
export const w2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Example Wages",
  employerEin: "00-0000529",
  employee: { firstName: "Eira", lastName: "Example", ssn: "666-00-0530" },
  box1: 145500,
  box2: 19500,
  box3: 145500,
  box4: 9021,
  box5: 145500,
  box6: 2109.75,
  box15: "CA",
  box16: 145500,
  box17: 7900,
};
export const qKey = "payer.example-plan.1099q";
export const costKey = "education.qtp_student.eri";
export const form1099Q = {
  record: "plan-a",
  payerName: "Example Plan",
  payerTin: "00-0000530",
  recipient: { firstName: "Eira", lastName: "Example", ssn: "666-00-0530" },
  box1: 20000,
  box2: 5000,
  box3: 15000,
  box5: "state",
  box6: true,
};
export const costs = {
  forms: [{ key: qKey, record: form1099Q.record, recipient: "taxpayer" }],
  tuitionAndFees: 10000,
  roomAndBoard: 6000,
  taxFreeAssistance: 0,
  otherCreditExpenses: 0,
  special: "none",
};
export const family = [
  id("name.first", "Eira"),
  id("name.last", "Example"),
  id("ssn", "666-00-0530"),
  id("dob", "02/02/1979"),
  id("occupation", "Designer"),
  id("phone", "916-555-0100"),
  id("address.street", "1 Example Road"),
  id("address.city", "Sacramento"),
  id("address.state", "CA"),
  id("address.zip", "95814"),
  id("address.county", "Sacramento"),
  fact("health_coverage", "health_coverage.full_year_mec", true),
  fact("use_tax", "use_tax.owed_amount", 0),
  id("spouse.name.first", "Teo"),
  id("spouse.name.last", "Example"),
  id("spouse.ssn", "666-00-0531"),
  id("spouse.dob", "03/03/1980"),
  id("spouse.occupation", "Homemaker"),
  fact("wages", makeW2FactKey("example"), w2, "Example Wages W-2"),
  fact("dependents", makeDependentFactKey("eri"), {
    firstName: "Eri",
    lastName: "Example",
    ssn: credit.studentSsn,
    relationship: "Daughter",
    dob: "04/02/2006",
    monthsLivedWithYou: 12,
    livedInUs: true,
    usCitizenOrResident: true,
    fullTimeStudent: true,
    permanentlyDisabled: false,
  }),
];
export const withCredit = [
  ...family,
  fact(
    "education",
    college,
    {
      filerName: "Example College",
      filerAddress: { line1: "1 Example Way", city: "Sacramento", state: "CA", zip: "95814" },
      filerEin: "00-0000531",
      studentName: credit.studentName,
      studentTin: credit.studentSsn,
      box1: 10000,
      box8: true,
    },
    "Example College Form 1098-T",
  ),
  fact("education", creditKey, credit),
];
export const eiraFacts = [
  ...withCredit,
  fact("education", qKey, form1099Q, "Example Plan Form 1099-Q"),
  fact("education", costKey, costs),
];

const dec = (key: string, decision: unknown, rationale: string) =>
  decisionRow({ userId, taxYear: 2025, key, decision, rationale });
export const eiraDecisions = [
  dec("decisions.scope.must_file_federal", true, "Wages exceed the filing threshold."),
  dec("decisions.scope.filing_status", "married_filing_jointly", "Married, filing jointly."),
  dec("decisions.scope.has_digital_assets", false, "None."),
  dec("decisions.scope.has_reportable_sales", false, "No sales."),
  dec("decisions.itemize_vs_standard", "standard", "No itemized expenses."),
  dec("decisions.scope.must_file_ca_540", true, "Resident couple over threshold."),
  dec("decisions.scope.mailing_same_as_principal_residence", true, "Mailing address is the home."),
  dec("decisions.scope.use_tax_zero_reason", "no_use_tax_owed", "No out-of-state purchases."),
  dec("decisions.refund.refund_full_overpayment_ca", true, "Refund all."),
  dec("decisions.scope.ca_residency", "full_year", "Both lived in California all year."),
  dec("decisions.refund.refund_full_overpayment_federal", true, "Refund all."),
];
