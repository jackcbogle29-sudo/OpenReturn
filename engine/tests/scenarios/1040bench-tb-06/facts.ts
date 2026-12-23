/* Source: 1040Bench tb-06 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeDependentFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type DependentFactValue,
  type K1HoldingFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  fact,
  limitedPartnerK1,
  rentalFacts,
  soleShareholderK1,
  spouseFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "NATHANIEL",
  middleInitial: "J",
  lastName: "ABERNATHY",
  ssn: "900-00-2068",
  address: { line1: "2411 TAYLORSVILLE RD", city: "LOUISVILLE", state: "KY", zip: "40205" },
};
/* The Bluegrass K-1 prints the middle initial and the last four digits. */
const spouse = {
  firstName: "CORINNE",
  middleInitial: "R",
  lastName: "ABERNATHY",
  ssn: "900-00-7719",
};

const mother: DependentFactValue = {
  firstName: "RUTH",
  lastName: "ABERNATHY",
  ssn: "900-00-5560",
  relationship: "Parent",
  dob: "03/10/1955",
  monthsLivedWithYou: 12,
  livedInUs: true,
  usCitizenOrResident: true,
  grossIncome: 0, // Social Security only, none of it taxable
};

const w2: W2FactValue = {
  owner: "taxpayer",
  employerName: "FALLS CITY ENGINEERING GROUP PLLC",
  employerEin: "00-0614490",
  employerAddress: {
    line1: "400 W MARKET ST",
    line2: "STE 1800",
    city: "LOUISVILLE",
    state: "KY",
    zip: "40202",
  },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "KY",
  box16: 60000,
  box17: 2400,
  box19: 1320,
  box20: "LOUISVILLE METRO OLT",
};

const craftHolding: K1HoldingFactValue = {
  owner: "spouse",
  materiallyParticipated: false,
  netIncomeSource: "none",
  partnershipBasisAtStart: 36300, // K-1 item L 27,500 plus item K1 8,800: the note does not state it
};
const signworksHolding: K1HoldingFactValue = { owner: "taxpayer", materiallyParticipated: true };

export const tb06Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  ...spouseFacts(spouse, "04/02/1986"),
  fact("dependents", makeDependentFactKey("ruth"), mother, NOTE),
  fact("wages", makeW2FactKey("falls-city-engineering"), w2, "docs/FallsCity_W2_2025.pdf"),
  fact(
    "k1",
    makePartnershipK1FactKey("bluegrass-craft"),
    limitedPartnerK1({
      entityName: "BLUEGRASS CRAFT PARTNERS LP",
      entityEin: "00-0398814",
      percent: 1.5,
      liabilitiesAtStart: { nonrecourse: 8800 },
      liabilitiesAtEnd: { nonrecourse: 8400 },
      capitalAtStart: 27500,
      netIncome: 4200,
      boxes: [{ box: "1", amount: 4200 }],
    }),
    "docs/BluegrassCraft_K1_2025_CAbernathy.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("bluegrass-craft"), craftHolding, NOTE),
  fact(
    "k1",
    makeSCorporationK1FactKey("ohio-river-signworks"),
    soleShareholderK1({
      entityName: "OHIO RIVER SIGNWORKS INC",
      entityEin: "00-0844019",
      boxes: [{ box: "1", amount: 4200 }],
    }),
    "docs/OhioRiverSignworks_K1_2025.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("ohio-river-signworks"), signworksHolding, NOTE),
  ...rentalFacts(
    "1405-highland-ave",
    { street: "1405 HIGHLAND AVE", city: "LOUISVILLE", state: "KY", zip: "40204" },
    "docs/CommonwealthHomeLending_1098_rental.pdf",
  ),
];
