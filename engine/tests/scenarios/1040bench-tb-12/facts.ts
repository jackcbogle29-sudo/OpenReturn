/* Source: 1040Bench tb-12 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  SECTION_1231_KEYS,
  makeK1HoldingFactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1Box,
  type K1HoldingFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  fact,
  soleShareholderK1,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "LENA",
  middleInitial: "G",
  lastName: "MARCHETTI",
  ssn: "900-00-0846",
  address: { line1: "77 WHITNEY ST", city: "HARTFORD", state: "CT", zip: "06105" },
};

const w2: W2FactValue = {
  employerName: "CHARTER OAK ACTUARIAL LLC",
  employerEin: "00-0826614",
  employerAddress: { line1: "185 ASYLUM ST", city: "HARTFORD", state: "CT", zip: "06103" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "CT",
  box16: 60000,
  box17: 2760,
};

/* No material participation: the note names a full-time job and no wages from the corporations (README). */
const corporation = (
  file: string,
  entityId: string,
  entityName: string,
  entityEin: string,
  boxes: K1Box[],
  own: { amendedK1?: boolean; holding?: K1HoldingFactValue } = {},
): TaxFactRow[] => [
  fact(
    "k1",
    makeSCorporationK1FactKey(entityId),
    soleShareholderK1({ entityName, entityEin, boxes, amendedK1: own.amendedK1 ?? false }),
    `docs/${file}`,
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(entityId),
    {
      materiallyParticipated: false,
      netIncomeSource: "none",
      carriedLosses: {},
      ...own.holding,
    },
    NOTE,
  ),
];

export const tb12Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("charter-oak"), w2, "docs/CharterOak_W2_2025.pdf"),
  /* Its footnote: the shareholder does not take part in managing the rental. */
  ...corporation(
    "Wethersfield_Rentals_K1.pdf",
    "wethersfield-rentals",
    "WETHERSFIELD RENTALS INC",
    "00-0193307",
    [{ box: "2", amount: 680 }],
    { holding: { activelyParticipated: false, realEstateProfessional: false } },
  ),
  ...corporation(
    "Farmington_Note_Holdings_K1.pdf",
    "farmington-note",
    "FARMINGTON NOTE HOLDINGS INC",
    "00-0574401",
    [
      { box: "4", amount: 450 },
      { box: "17", code: "A", amount: 450 },
    ],
  ),
  /* The amended K-1, which replaces the first one ($640 and $480). */
  ...corporation(
    "Nutmeg_Equity_K1_AMENDED.pdf",
    "nutmeg-equity",
    "NUTMEG EQUITY HOLDINGS INC",
    "00-0360672",
    [
      { box: "5a", amount: 600 },
      { box: "5b", amount: 450 },
      { box: "17", code: "A", amount: 600 },
    ],
    { amendedK1: true },
  ),
  ...corporation(
    "Glastonbury_Capital_K1.pdf",
    "glastonbury-capital",
    "GLASTONBURY CAPITAL INC",
    "00-0458812",
    [{ box: "8a", amount: 880 }],
  ),
  ...corporation(
    "CTRiverMachinery_K1.pdf",
    "connecticut-river",
    "CONNECTICUT RIVER MACHINERY INC",
    "00-0712245",
    [{ box: "9", amount: 700 }],
  ),
  fact("other", SECTION_1231_KEYS.nonrecapturedLosses, 0, NOTE),
];
