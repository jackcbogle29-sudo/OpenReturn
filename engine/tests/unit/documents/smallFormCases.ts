/*
 * One full value for each small form and Schedule K-1: every box is filled, and
 * the amounts and names are long, so a value that has no room shows.
 */

import type { PartnershipK1FactValue, TrustK1FactValue } from "../../../src/facts/index.js";
import { form1095ALayout } from "../../scenarios/documents/form1095A.js";
import { form1098ELayout } from "../../scenarios/documents/form1098E.js";
import { form1098TLayout } from "../../scenarios/documents/form1098T.js";
import { form1099DivLayout } from "../../scenarios/documents/form1099Div.js";
import { form1099GLayout, form1099GMailerLayout } from "../../scenarios/documents/form1099G.js";
import { form1099KLayout } from "../../scenarios/documents/form1099K.js";
import { form1099MiscLayout } from "../../scenarios/documents/form1099Misc.js";
import { form1099NecLayout } from "../../scenarios/documents/form1099Nec.js";
import { form1099QLayout } from "../../scenarios/documents/form1099Q.js";
import { form1099SLayout } from "../../scenarios/documents/form1099S.js";
import { form1099SALayout } from "../../scenarios/documents/form1099SA.js";
import { formW2GLayout } from "../../scenarios/documents/formW2G.js";
import {
  drawDocument,
  type DocumentParties,
  type DrawLayout,
} from "../../scenarios/documents/layout.js";
import { scheduleK1Form1041Layout } from "../../scenarios/documents/scheduleK1Form1041.js";
import { scheduleK1Form1065Layout } from "../../scenarios/documents/scheduleK1Form1065.js";
import {
  scheduleK1Form1120SLayout,
  type PrintedSCorporationK1,
} from "../../scenarios/documents/scheduleK1Form1120S.js";
import { scheduleK1SoftwareLayout } from "../../scenarios/documents/scheduleK1Software.js";
import { ssa1099Layout } from "../../scenarios/documents/ssa1099.js";

const TAX_YEAR = 2025;

export const PARTIES: DocumentParties = {
  issuer: {
    street: "14900 South Old Territorial Annex Road, Suite 1450-B",
    cityStateZip: "Rancho Alder Heights, CA 92688-0000",
    phone: "(555) 555-0142",
  },
  recipient: {
    name: "Maximiliana Anneliese Featherstone-Wolfe III",
    tin: "400-00-9181",
    street: "104729 Northwest Willamette Boulevard, Apartment 1207-C",
    cityStateZip: "Lake Alder Landing, CA 92363-1234",
  },
  accountNumber: "0000-9981-2210-ABCD-7781",
};

const PAYER = {
  payerName: "Consolidated Intermountain Agricultural & Mineral Royalty Trust",
  payerTin: "00-0009799",
};

/* Amounts of seven digits and cents, all different. */
const amounts = (boxes: string[]): Record<string, number> =>
  Object.fromEntries(boxes.map((box, index) => [box, 1234567.89 + index * 1011]));

const boxesOf = (box: string, codes: string[]) =>
  codes.map((code, index) => ({ box, code, amount: 7345678 - index * 1111 }));

const SECTION_199A = {
  businessName: "Intermountain Royalty Operations",
  qualifiedBusinessIncome: -2345678,
  w2Wages: 1200345,
  qualifiedPropertyUbia: 8900456,
  specifiedService: true,
  section199ADividends: 640,
  qualifiedPtpIncome: -5120,
};

const PARTNER_K1: PartnershipK1FactValue = {
  form: "1065",
  entityName: PAYER.payerName,
  entityEin: PAYER.payerTin,
  publiclyTraded: true,
  finalK1: true,
  amendedK1: true,
  partnerType: "general",
  profitPercent: 12.345678,
  lossPercent: 12.345679,
  capitalPercent: 12.34568,
  decreasedBySale: true,
  decreasedByExchange: true,
  liabilitiesAtStart: { nonrecourse: 101, qualifiedNonrecourseFinancing: 102, recourse: 103 },
  liabilitiesAtEnd: { nonrecourse: 9001234, qualifiedNonrecourseFinancing: 105, recourse: 106 },
  liabilitiesGuaranteed: true,
  capitalAccount: {
    beginning: 9201234,
    contributed: 202,
    currentYearNetIncome: -9203234,
    otherIncreaseOrDecrease: -204,
    withdrawalsAndDistributions: 205,
    ending: 206,
  },
  contributedBuiltInGainProperty: true,
  section704cAtStart: -301,
  section704cAtEnd: 302,
  scheduleK3Attached: true,
  moreThanOneAtRiskActivity: true,
  moreThanOnePassiveActivity: true,
  boxes: [
    { box: "1", amount: -8123456 },
    { box: "5", amount: 2345 },
    ...boxesOf("11", ["A"]),
    ...boxesOf("13", ["A", "H", "AE"]),
    ...boxesOf("20", ["A", "B"]),
    { box: "20", code: "Z" },
    { box: "21", amount: 77 },
  ],
  section199A: SECTION_199A,
};

/* More items than the face has rows, and two that print on the statement only. */
export const FULL_K1: PartnershipK1FactValue = {
  ...PARTNER_K1,
  boxes: [
    ...PARTNER_K1.boxes,
    ...boxesOf("11", ["C", "ZZ"]),
    ...boxesOf("13", ["B", "J", "L", "ZZ"]),
    ...boxesOf("15", ["A", "J", "L", "P", "AE"]),
    ...boxesOf("17", ["A", "B", "C", "D", "F"]),
    ...boxesOf("20", ["N", "V", "AE", "AG", "AO", "ZZ"]),
  ],
};

const SHAREHOLDER_K1: PrintedSCorporationK1 = {
  form: "1120-S",
  entityName: PAYER.payerName,
  entityEin: PAYER.payerTin,
  finalK1: true,
  amendedK1: true,
  allocationPercent: 33.333333,
  totalShares: { atStart: 3000, atEnd: 4500 },
  sharesAtStart: 1000,
  sharesAtEnd: 1500,
  loansAtStart: 25000,
  loansAtEnd: 26000,
  scheduleK3Attached: true,
  moreThanOneAtRiskActivity: true,
  moreThanOnePassiveActivity: true,
  boxes: [{ box: "1", amount: 812345 }, ...boxesOf("12", ["A", "H"]), { box: "17", code: "V" }],
  section199A: SECTION_199A,
};

const BENEFICIARY_K1: TrustK1FactValue = {
  form: "1041",
  entityName: "Featherstone Family Trust",
  entityEin: PAYER.payerTin,
  finalK1: true,
  finalYearOfEntity: true,
  boxes: [{ box: "1", amount: 2345 }, ...boxesOf("11", ["C", "D"]), { box: "14", code: "I" }],
  section199A: SECTION_199A,
};

const SCHOOL = {
  line1: "1 College Green",
  line2: "Bursar",
  city: "Alder",
  state: "CA",
  zip: "92363",
};

const MARKETPLACE_ROW = { enrollmentPremium: 1822.4, slcspPremium: 1911.05, advancePayment: 640 };

export interface FormCase {
  name: string;
  draw: (value?: object) => ReturnType<typeof drawDocument>;
  value: object;
  /* What the form has no place for. */
  notOnForm: string[];
}

const layoutCase = <Value extends object>(
  name: string,
  layout: DrawLayout<Value>,
  value: Value,
  notOnForm: string[] = [],
): FormCase => ({
  name,
  value,
  notOnForm,
  draw: (changed) => drawDocument(layout, { ...value, ...changed }, PARTIES, TAX_YEAR),
});

const NO_PHONE = ["issuer.phone"];
const K1_HAS_NO = ["issuer.phone", "accountNumber"];
const NO_PAYER = ["issuer.street", "issuer.cityStateZip", "issuer.phone", "accountNumber"];

const GOVERNMENT = {
  ...PAYER,
  farmId: "home",
  ...amounts(["box1", "box2", "box4", "box5", "box6", "box7", "box9", "box11"]),
  box3: "2023",
  box8: true,
  box10a: "CA",
  box10b: "800-1234-5-QXYZ",
};

export const CASES: FormCase[] = [
  layoutCase("1099-NEC", form1099NecLayout, {
    ...PAYER,
    accountNumber: "V-20418",
    businessId: "design",
    ...amounts(["box1", "box3", "box4", "box5", "box7"]),
    box2: true,
    box6: "CA/000-0000-7",
  }),
  layoutCase("1099-MISC", form1099MiscLayout, {
    ...PAYER,
    rentalPropertyId: "well-1",
    ...amounts([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 15, 16, 18].map((box) => `box${box}`)),
    box7: true,
    box13: true,
    box17: "CA/800-1234-5",
  }),
  layoutCase("1099-G", form1099GLayout, GOVERNMENT),
  layoutCase("1099-G mailer", form1099GMailerLayout, GOVERNMENT),
  layoutCase("1098-E", form1098ELayout, {
    lenderName: PAYER.payerName,
    lenderTin: PAYER.payerTin,
    box1: 2499.99,
    box2: true,
  }),
  layoutCase("1099-Q", form1099QLayout, {
    ...PAYER,
    box1: 1234567.89,
    box2: -4567.89,
    box3: 1239135.78,
    box4a: true,
    box4b: true,
    box5a: true,
    box5b: true,
    box5c: true,
    box6: true,
    box7: "FMV 12/31/2025: $1,234,567.89   Distribution code 1",
  }),
  layoutCase(
    "W-2G",
    formW2GLayout,
    {
      ...PAYER,
      ...amounts(["box4", "box7", "box14", "box15", "box16", "box17"]),
      box1: 12345678.9,
      box2: "12/31/2025",
      box3: "Progressive Slot Machine Jackpot",
      box5: "SM-000004418827-2025-12-31",
      box6: "12",
      box8: "0004418",
      box10: "Main Cage 14",
      box11: "CA DL 0000417",
      box12: "Passport 000000000",
      box13: "CA/00-0009799-0001",
      box18: "Unincorporated Alder County",
    },
    ["accountNumber"],
  ),
  layoutCase("K-1 1065", scheduleK1Form1065Layout, PARTNER_K1, K1_HAS_NO),
  layoutCase("K-1 1065 software", scheduleK1SoftwareLayout, PARTNER_K1, K1_HAS_NO),
  layoutCase("K-1 1065 software, full", scheduleK1SoftwareLayout, FULL_K1, K1_HAS_NO),
  layoutCase("K-1 1120-S", scheduleK1Form1120SLayout, SHAREHOLDER_K1, K1_HAS_NO),
  layoutCase("K-1 1041, trust", scheduleK1Form1041Layout, BENEFICIARY_K1, K1_HAS_NO),
  layoutCase(
    "K-1 1041, estate",
    scheduleK1Form1041Layout,
    { ...BENEFICIARY_K1, entityName: "Estate of Ada Featherstone", isEstate: true },
    K1_HAS_NO,
  ),
  layoutCase(
    "SSA-1099",
    ssa1099Layout,
    {
      payerName: "Social Security Administration",
      box3: 48211.6,
      box4: 0,
      box5: 48211.6,
      box6: 4821,
      paidForLastYear: 12_004.4,
      medicarePremiums: 2220.1,
      claimNumber: "400-00-9102C1",
    },
    ["issuer.name", ...NO_PAYER],
  ),
  layoutCase(
    "1095-A",
    form1095ALayout,
    {
      marketplaceId: "CA",
      policyNumber: "0001884217",
      issuerName: "Alder Valley Health Plan",
      recipient: { name: "Maximiliana Featherstone", ssn: "400-00-9181" },
      recipientSpouse: { name: "Rowan Featherstone", dob: "02/14/1981" },
      policyStartDate: "01/01/2025",
      policyEndDate: "12/31/2025",
      address: { street: "104729 Willamette Blvd", city: "Alder", state: "CA", zip: "92363" },
      coveredIndividuals: [
        { name: "Maximiliana Featherstone", ssn: "400-00-9181", startDate: "01/01/2025" },
        { name: "Wren Featherstone", dob: "07/09/2016", endDate: "12/31/2025" },
      ],
      months: Array.from({ length: 12 }, () => MARKETPLACE_ROW),
      annualTotals: { enrollmentPremium: 21868.8, slcspPremium: 22932.6, advancePayment: 7680 },
    },
    ["recipient.cityStateZip", ...NO_PAYER],
  ),
  layoutCase(
    "1098-T",
    form1098TLayout,
    {
      filerName: "Alder Coast University",
      filerAddress: SCHOOL,
      filerEin: "00-0009961",
      studentName: "Wren Featherstone",
      studentTin: "400-00-9183",
      ...amounts(["box1", "box4", "box5", "box6", "box10"]),
      box7: true,
      box8: true,
      box9: true,
    },
    NO_PHONE,
  ),
  layoutCase("1099-SA", form1099SALayout, {
    ...PAYER,
    ...amounts(["box2", "box4"]),
    box1: 3120.55,
    box3: "1",
    box5: "HSA",
  }),
  layoutCase(
    "1099-S",
    form1099SLayout,
    {
      filerName: "Alder Title & Escrow",
      filerTin: "00-0009970",
      box1: "2025-06-30",
      box2: 1875000,
      box3: "104729 Northwest Willamette Boulevard, Lake Alder Landing, CA 92363, lot 14",
      box4: true,
      box5: true,
      box6: 4112.35,
    },
    NO_PHONE,
  ),
  layoutCase("1099-K", form1099KLayout, {
    filerName: "Alder Pay",
    filerTin: "00-0009971",
    filerType: "payment_settlement_entity",
    transactionType: "payment_card",
    businessId: "design",
    box1a: 1234567.89,
    ...amounts(["box1b", "box4", "box8"]),
    months: Array.from({ length: 12 }, (_, month) => 1_102_880.6 + month),
    box2: "7399",
    box3: 4182,
    box6: "CA",
    box7: "800-1234-5",
  }),
  layoutCase(
    "1099-DIV",
    form1099DivLayout,
    {
      ...PAYER,
      ...amounts(
        ["1a", "1b", "2a", "2b", "2d", "3", "4", "5", "6", "7", "9", "10", "12", "13", "16"].map(
          (box) => `box${box}`,
        ),
      ),
      box8: "Various",
      box14: "CA",
      box15: "800-1234-5",
    },
    NO_PHONE,
  ),
];
