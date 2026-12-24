/* Source: 1040Bench tb-03 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeDependentFactKey,
  makeDividendFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeW2FactKey,
  type DependentFactValue,
  type DividendFactValue,
  type K1HoldingFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  estimatedPaymentFacts,
  fact,
  limitedPartnerK1,
  rentalFacts,
  saleFacts,
  spouseFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const CAPITOL_SQUARE = "docs/CapitolSquare_Consolidated1099_2025.pdf";

const taxpayer = {
  firstName: "JORDAN",
  middleInitial: "K",
  lastName: "BRENNAN-SATO",
  ssn: "900-00-4410",
  address: { line1: "3106 HARGROVE ST", city: "MADISON", state: "WI", zip: "53714" },
};
const spouse = { firstName: "ALEXIS", lastName: "BRENNAN-SATO", ssn: "900-00-4411" };

const son: DependentFactValue = {
  firstName: "THEO",
  lastName: "BRENNAN-SATO",
  ssn: "900-00-4412",
  relationship: "Son",
  dob: "06/15/2017",
  monthsLivedWithYou: 12,
  livedInUs: true,
  usCitizenOrResident: true,
};

const w2: W2FactValue = {
  owner: "taxpayer",
  employerName: "ISTHMUS ANALYTICS LLC",
  employerEin: "00-0419088",
  employerAddress: {
    line1: "1 E WASHINGTON AVE",
    line2: "STE 900",
    city: "MADISON",
    state: "WI",
    zip: "53703",
  },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "WI",
  box16: 60000,
  box17: 2940,
};

const dividends: DividendFactValue = {
  payerName: "CAPITOL SQUARE INVESTMENTS LLC",
  payerTin: "00-0730055",
  box1a: 1200,
  box1b: 1000,
};

const storageHolding: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  netIncomeSource: "none",
  partnershipBasisAtStart: 60800, // K-1 item L 39,800 plus item K1 21,000: the note does not state it
};

export const tb03Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  ...spouseFacts(spouse, "04/02/1986"),
  fact("dependents", makeDependentFactKey("theo"), son, NOTE),
  fact("wages", makeW2FactKey("isthmus-analytics"), w2, "docs/Isthmus_W2_2025_JBS.pdf"),
  fact("investment_income", makeDividendFactKey("capitol-square"), dividends, CAPITOL_SQUARE),
  ...saleFacts(
    "capitol-square",
    CAPITOL_SQUARE,
    {
      description: "TALLGRASS MEDICAL DEVICES INC COM",
      cusip: "999TGM104",
      symbol: "TGMD",
      dateAcquired: "02/01/2025",
      dateSold: "09/15/2025",
    },
    [
      { tradeId: "tgmd-1", quantity: 30, proceeds: 1500, costBasis: 1236.5 },
      { tradeId: "tgmd-2", quantity: 30, proceeds: 1500, costBasis: 1251.2 },
      { tradeId: "tgmd-3", quantity: 25, proceeds: 1250, costBasis: 1062.75 },
      { tradeId: "tgmd-4", quantity: 15, proceeds: 750, costBasis: 649.55 },
    ],
  ),
  ...rentalFacts(
    "2219-atwood-ave",
    { street: "2219 ATWOOD AVE", city: "MADISON", state: "WI", zip: "53704" },
    "docs/BadgerHeritageCU_1098_2025.pdf",
  ),
  fact(
    "k1",
    makePartnershipK1FactKey("lakeview-storage"),
    limitedPartnerK1({
      entityName: "LAKEVIEW STORAGE PARTNERS LP",
      entityEin: "00-0538421",
      percent: 0.875,
      liabilitiesAtStart: { nonrecourse: 21000 },
      liabilitiesAtEnd: { nonrecourse: 20200 },
      capitalAtStart: 39800,
      netIncome: 4200,
      boxes: [{ box: "1", amount: 4200 }],
    }),
    "docs/LakeviewStorage_K1_2025.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("lakeview-storage"), storageHolding, NOTE),
  ...estimatedPaymentFacts,
];
