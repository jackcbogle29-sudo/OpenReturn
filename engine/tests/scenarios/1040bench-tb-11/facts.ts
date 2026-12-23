/* Source: 1040Bench tb-11 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  fact,
  limitedPartnerK1,
  saleFacts,
  soleShareholderK1,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "RACHEL",
  middleInitial: "O",
  lastName: "OKAFOR-LINDQVIST",
  ssn: "900-00-4583",
  address: {
    line1: "4410 WORNALL RD",
    line2: "APT 6",
    city: "KANSAS CITY",
    state: "MO",
    zip: "64111",
  },
};

const w2: W2FactValue = {
  employerName: "WESTPORT DATA COOPERATIVE",
  employerEin: "00-0281164",
  employerAddress: {
    line1: "4050 PENNSYLVANIA AVE",
    city: "KANSAS CITY",
    state: "MO",
    zip: "64111",
  },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "MO",
  box16: 60000,
  box17: 2580,
  box19: 600,
  box20: "KC EARNINGS TAX",
};

const investment: K1HoldingFactValue = {
  materiallyParticipated: false,
  netIncomeSource: "none",
  carriedLosses: {},
};

/*
 * The taxpayer runs the courier business, and takes no part in the depot rental
 * (box 2). The K-1's footnote: the tenant of the depot building is unrelated.
 */
const courierHolding: K1HoldingFactValue = {
  materiallyParticipated: true,
  activelyParticipated: false,
  realEstateProfessional: false,
  netIncomeSource: "none",
  carriedLosses: {},
};

/* The K-1s are in the row order of the key's Schedule E line 28. */
export const tb11Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("westport-data"), w2, "docs/WestportData_W2_2025.pdf"),
  ...saleFacts(
    "river-market",
    "docs/RiverMarket_2025_Tax_Package.pdf",
    {
      description: "PRAIRIE WIND ENERGY CORP",
      cusip: "999PWE109",
      symbol: "PWEC",
      dateAcquired: "02/01/2025",
      dateSold: "09/15/2025",
    },
    [
      { tradeId: "pwec-1", quantity: 25, proceeds: 1250, costBasis: 1030 },
      { tradeId: "pwec-2", quantity: 25, proceeds: 1250, costBasis: 1045 },
      { tradeId: "pwec-3", quantity: 50, proceeds: 2500, costBasis: 2125 },
    ],
  ),
  fact(
    "k1",
    makePartnershipK1FactKey("crossroads-equipment"),
    limitedPartnerK1({
      entityName: "CROSSROADS EQUIPMENT PARTNERS LP",
      entityEin: "00-0360119",
      percent: 0.25,
      capitalAtStart: 8200,
      netIncome: 751,
      boxes: [
        { box: "1", amount: 1 },
        { box: "11", code: "L", amount: 750 },
      ],
    }),
    "docs/CrossroadsEquipment_K1.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("crossroads-equipment"), investment, NOTE),
  fact(
    "k1",
    makePartnershipK1FactKey("plaza-municipal-income"),
    limitedPartnerK1({
      entityName: "PLAZA MUNICIPAL INCOME PARTNERS LP",
      entityEin: "00-0529903",
      percent: 0.09,
      capitalAtStart: 12900,
      netIncome: 1,
      boxes: [
        { box: "1", amount: 1 },
        { box: "18", code: "A", amount: 300 },
        { box: "18", code: "B", amount: 200 },
        { box: "18", code: "C", amount: 150 },
      ],
    }),
    "docs/PlazaMunicipalIncome_K1.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("plaza-municipal-income"), investment, NOTE),
  fact(
    "k1",
    makeSCorporationK1FactKey("northland-courier"),
    soleShareholderK1({
      entityName: "NORTHLAND COURIER SERVICES INC",
      entityEin: "00-0752184",
      boxes: [
        { box: "1", amount: 4200 },
        { box: "2", amount: 600 },
      ],
    }),
    "docs/NorthlandCourier_K1_2025.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("northland-courier"), courierHolding, NOTE),
  fact(
    "k1",
    makePartnershipK1FactKey("brookside-dividend"),
    limitedPartnerK1({
      entityName: "BROOKSIDE DIVIDEND PARTNERS LP",
      entityEin: "00-0613270",
      percent: 0.14,
      capitalAtStart: 15500,
      netIncome: 600,
      boxes: [
        { box: "6a", amount: 600 },
        { box: "6b", amount: 450 },
        { box: "20", code: "A", amount: 600 },
      ],
    }),
    "docs/BrooksideDividend_K1.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("brookside-dividend"), investment, NOTE),
];
