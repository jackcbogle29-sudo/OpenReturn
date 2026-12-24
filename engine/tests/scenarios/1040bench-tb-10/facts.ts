/* Source: 1040Bench tb-10 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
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
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "TOMAS",
  middleInitial: "A",
  lastName: "FERREIRA",
  ssn: "900-00-6640",
  address: { line1: "3318 W 38TH AVE", city: "DENVER", state: "CO", zip: "80211" },
};

const w2: W2FactValue = {
  employerName: "CHERRY CREEK DENTAL GROUP PC",
  employerEin: "00-0844126",
  employerAddress: { line1: "3600 E ALAMEDA AVE", city: "DENVER", state: "CO", zip: "80209" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "CO",
  box16: 60000,
  box17: 2640,
};

const holding: K1HoldingFactValue = {
  materiallyParticipated: false,
  partnershipBasisAtStart: 9500, // K-1 item L 6,400 plus item K1 3,100: the note does not state it
};

export const tb10Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("cherry-creek-dental"), w2, "docs/CherryCreekDental_W2_2025.pdf"),
  fact(
    "k1",
    makePartnershipK1FactKey("front-range-survey"),
    limitedPartnerK1({
      entityName: "FRONT RANGE SURVEY PARTNERS LLC",
      entityEin: "00-0477209",
      percent: 1,
      liabilitiesAtStart: { recourse: 3100 },
      liabilitiesAtEnd: { recourse: 2950 },
      capitalAtStart: 6400,
      netIncome: 0,
      boxes: [
        { box: "4a", amount: 5000 },
        { box: "4c", amount: 5000 },
        { box: "14", code: "A", amount: 5000 },
      ],
    }),
    "docs/FrontRangeSurvey_2025_K1.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("front-range-survey"), holding, NOTE),
];
