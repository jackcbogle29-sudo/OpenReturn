/* Source: 1040Bench tb-15 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  makeRetirementDistributionFactKey,
  makeTraditionalIraFactKey,
  makeW2FactKey,
  type RetirementDistributionFactValue,
  type TraditionalIraFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { NOTE, W2_BOXES_1_TO_6, fact, taxpayerFacts } from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "BRENDAN",
  middleInitial: "P",
  lastName: "MULCAHY",
  ssn: "900-00-3367",
  address: { line1: "619 GREENFIELD AVE", city: "PITTSBURGH", state: "PA", zip: "15207" },
};

const w2: W2FactValue = {
  employerName: "THREE RIVERS FREIGHT AUDIT INC",
  employerEin: "00-0558107",
  employerAddress: {
    line1: "600 GRANT ST",
    line2: "STE 1400",
    city: "PITTSBURGH",
    state: "PA",
    zip: "15219",
  },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box14: [{ label: "PA SUI", amount: 42 }],
  box15: "PA",
  box16: 60000,
  box17: 1842,
  box19: 1800,
  box20: "PITTSBURGH EIT",
};

const distribution: RetirementDistributionFactValue = {
  payerName: "ALLEGHENY RIDGE TRUST COMPANY",
  payerTin: "00-0661950",
  box1: 20000,
  box2a: 20000,
  box2b: { totalDistribution: true },
  box4: 2000,
  box7: "1",
  box7IraSepSimple: true,
  box9a: 100,
  box13: "05/12/2025",
};

const ira: TraditionalIraFactValue = {
  basisPriorYears: 0,
  yearEndValue: 0,
  rolledOver: 0,
  convertedToRoth: 0,
  nondeductibleContributions: 0,
  contributionsMadeIn2026: 0,
};

export const tb15Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("three-rivers"), w2, "docs/W2_ThreeRivers_2025.pdf"),
  fact(
    "retirement",
    makeRetirementDistributionFactKey("allegheny-ridge", "ira"),
    distribution,
    "docs/AlleghenyRidge_1099R_2025.pdf",
  ),
  fact("retirement", makeTraditionalIraFactKey("taxpayer"), ira, NOTE),
];
