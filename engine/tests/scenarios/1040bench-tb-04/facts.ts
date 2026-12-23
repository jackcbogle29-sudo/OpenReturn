/* Source: 1040Bench tb-04 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeDividendFactKey,
  makeIsoExerciseFactKey,
  makeW2FactKey,
  type DividendFactValue,
  type IsoExerciseFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  W2_BOXES_1_TO_6,
  fact,
  hsaFacts,
  isoAnswerFacts,
  saleFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const OAK_CITY = "docs/OakCity_2025_Form1099_Consolidated.pdf";

const taxpayer = {
  firstName: "FELIX",
  middleInitial: "O",
  lastName: "OKONKWO-BERG",
  ssn: "900-00-2754",
  address: {
    line1: "615 OBERLIN RD",
    line2: "APT 3B",
    city: "RALEIGH",
    state: "NC",
    zip: "27605",
  },
};

const w2: W2FactValue = {
  employerName: "TARHEEL BIOLOGICS INC",
  employerEin: "00-0587714",
  employerAddress: { line1: "4000 CENTENNIAL PKWY", city: "RALEIGH", state: "NC", zip: "27606" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box12: [{ code: "W", amount: 3000 }],
  box15: "NC",
  box16: 60000,
  box17: 2550,
};

const oakCityDividends: DividendFactValue = {
  payerName: "OAK CITY BROKERAGE LLC",
  payerTin: "00-0399417",
  box1a: 1200,
  box1b: 1000,
  box2a: 7500,
};
const sandhillsDividends: DividendFactValue = {
  payerName: "SANDHILLS REIT INCOME FUND",
  payerTin: "00-0846630",
  box1a: 1200,
  box1b: 1000,
  box5: 300,
};

const isoExercise: IsoExerciseFactValue = {
  employerName: "TARHEEL BIOLOGICS INC",
  employerTin: "00-0587714",
  box1: "05/17/2021",
  box2: "11/03/2025",
  box3: 8.5,
  box4: 48.5,
  box5: 1000,
};

export const tb04Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("tarheel-biologics"), w2, "docs/TarheelBiologics_W2_2025.pdf"),
  fact("investment_income", makeDividendFactKey("oak-city"), oakCityDividends, OAK_CITY),
  fact(
    "investment_income",
    makeDividendFactKey("sandhills-reit"),
    sandhillsDividends,
    "docs/SandhillsREIT_1099DIV_2025.pdf",
  ),
  ...saleFacts(
    "oak-city",
    OAK_CITY,
    {
      description: "CAPE FEAR SEMICONDUCTOR CORP",
      cusip: "999CFS306",
      symbol: "CFSC",
      dateAcquired: "02/01/2025",
      dateSold: "09/15/2025",
    },
    [
      { tradeId: "cfsc-1", quantity: 60, proceeds: 3000, costBasis: 2502 },
      { tradeId: "cfsc-2", quantity: 40, proceeds: 2000, costBasis: 1698 },
    ],
  ),
  ...hsaFacts(
    "pinewood",
    { payerName: "PINEWOOD HEALTH SAVINGS BANK", payerTin: "00-0241168" },
    "docs/Pinewood_HSA_1099SA_2025.pdf",
  ),
  fact(
    "other",
    makeIsoExerciseFactKey("tarheel-biologics", "2025-11-03"),
    isoExercise,
    "docs/TarheelBiologics_3921_2025.pdf",
  ),
  ...isoAnswerFacts,
];
