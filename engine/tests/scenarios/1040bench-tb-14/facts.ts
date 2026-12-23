/* Source: 1040Bench tb-14 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import { OTHER_INCOME_KEYS, makeW2FactKey, type W2FactValue } from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { NOTE, fact, taxpayerFacts } from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "YUSUF",
  middleInitial: "D",
  lastName: "HALVORSEN",
  ssn: "900-00-6477",
  address: { line1: "418 7TH ST", line2: "APT 2R", city: "BROOKLYN", state: "NY", zip: "11215" },
};

/* Two pages: the second has only the fifth box 12 item. */
const w2: W2FactValue = {
  employerName: "GOWANUS HOSPITALITY GROUP LLC",
  employerEin: "00-0736251",
  employerAddress: { line1: "350 3RD AVE", city: "BROOKLYN", state: "NY", zip: "11215" },
  employee: taxpayer,
  box1: 60000,
  box2: 6000,
  box3: 55000,
  box4: 3720,
  box5: 60000,
  box6: 870,
  box7: 5000,
  box11: 4000,
  box12: [
    { code: "DD", amount: 14400 },
    { code: "D", amount: 5000 },
    { code: "V", amount: 4200 },
    { code: "C", amount: 180 },
    { code: "J", amount: 900 },
  ],
  box13: { retirementPlan: true },
  box14: [
    { label: "NY SDI", amount: 31.2 },
    { label: "NY PFL", amount: 233.4 },
  ],
  box15: "NY",
  box16: 60000,
  box17: 2940,
  box19: 1860,
  box20: "NYC",
};

export const tb14Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("gowanus"), w2, "docs/GowanusHospitality_W2_2025.pdf"),
  fact("other", OTHER_INCOME_KEYS.nonqualifiedPensionInW2Box1, 4000, `W-2 box 11. ${NOTE}`),
];
