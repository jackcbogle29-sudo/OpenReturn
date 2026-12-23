/* Source: 1040Bench tb-13 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeIsoExerciseFactKey,
  makeW2FactKey,
  type IsoExerciseFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { W2_BOXES_1_TO_6, fact, isoAnswerFacts, taxpayerFacts } from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "KEVIN",
  middleInitial: "R",
  lastName: "ACHTERBERG",
  ssn: "900-00-5118",
  address: { line1: "1442 HAMILTON AVE", city: "SAN JOSE", state: "CA", zip: "95125" },
};

const w2: W2FactValue = {
  employerName: "QUILLFEATHER SYSTEMS INC",
  employerEin: "00-0915544",
  employerAddress: { line1: "2900 ORCHARD PKWY", city: "SAN JOSE", state: "CA", zip: "95134" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box14: [{ label: "CASDI", amount: 780 }],
  box15: "CA",
  box16: 60000,
  box17: 2980,
};

const isoExercise: IsoExerciseFactValue = {
  employerName: "QUILLFEATHER SYSTEMS INC",
  employerTin: "00-0915544",
  box1: "03/01/2022",
  box2: "08/12/2025",
  box3: 12,
  box4: 72,
  box5: 2500,
};

export const tb13Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("quillfeather"), w2, "docs/W2_Quillfeather_2025.pdf"),
  fact(
    "other",
    makeIsoExerciseFactKey("quillfeather", "2025-08-12"),
    isoExercise,
    "docs/Quillfeather_Form3921_2025.pdf",
  ),
  ...isoAnswerFacts,
];
