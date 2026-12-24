/* Source: 1040Bench tb-09 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  SPOUSE_KEYS,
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
  spouseFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "OWEN",
  middleInitial: "H",
  lastName: "TAKAHASHI-REYES",
  ssn: "900-00-5531",
  address: { line1: "2207 STUART AVE", city: "RICHMOND", state: "VA", zip: "23220" },
};
const spouse = { firstName: "MEI", lastName: "TAKAHASHI-REYES", ssn: "900-00-5532" };

const w2: W2FactValue = {
  employerName: "JAMES RIVER CREDIT ANALYTICS LLC",
  employerEin: "00-0911574",
  employerAddress: { line1: "1001 HAXALL POINT", city: "RICHMOND", state: "VA", zip: "23219" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "VA",
  box16: 60000,
  box17: 2910,
};

/* A limited partner in each, "all just investments". */
const partnership = (
  entityId: string,
  file: string,
  k1: Omit<Parameters<typeof limitedPartnerK1>[0], "netIncome">,
  holding: Partial<K1HoldingFactValue> = {},
): TaxFactRow[] => [
  fact(
    "k1",
    makePartnershipK1FactKey(entityId),
    limitedPartnerK1({ ...k1, netIncome: 751 }),
    `docs/${file}`,
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(entityId),
    {
      materiallyParticipated: false,
      netIncomeSource: "none",
      carriedLosses: {}, // the note has none; Cade asks
      ...holding,
    },
    NOTE,
  ),
];

export const tb09Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  ...spouseFacts(spouse, "04/02/1986"),
  fact("filing_status", SPOUSE_KEYS.itemizesSeparately, false, NOTE),
  fact("filing_status", SPOUSE_KEYS.livedApartLastSixMonths, false, NOTE),
  fact("filing_status", SPOUSE_KEYS.legallySeparatedApartAtYearEnd, false, NOTE),
  fact("wages", makeW2FactKey("james-river"), w2, "docs/W2_JamesRiverCredit_2025.pdf"),
  ...partnership("blue-ridge", "BlueRidgeOpportunity_K1_2025.pdf", {
    entityName: "BLUE RIDGE OPPORTUNITY FUND LP",
    entityEin: "00-0402271",
    percent: 0.0312,
    capitalAtStart: 14250,
    boxes: [
      { box: "1", amount: 1 },
      { box: "8", amount: 750 },
    ],
  }),
  ...partnership("tidewater", "Tidewater_RealAssets_K1_2025.pdf", {
    entityName: "TIDEWATER REAL ASSETS LP",
    entityEin: "00-0619087",
    percent: 0.0184,
    capitalAtStart: 9880,
    boxes: [
      { box: "1", amount: 1 },
      { box: "9a", amount: 750 },
    ],
  }),
  ...partnership(
    "shenandoah",
    "ShenandoahFutures_K1_2025.pdf",
    {
      entityName: "SHENANDOAH FUTURES PARTNERS LP",
      entityEin: "00-0285516",
      percent: 0.054,
      capitalAtStart: 11030,
      boxes: [
        { box: "1", amount: 1 },
        { box: "11", code: "C", amount: 750 },
      ],
    },
    { tradesFinancialInstruments: false }, // its statement does not call the fund a trader (README)
  ),
  ...partnership("rappahannock", "Rappahannock_Lending_K1_2025.pdf", {
    entityName: "RAPPAHANNOCK LENDING PARTNERS LP",
    entityEin: "00-0733462",
    percent: 0.12,
    capitalAtStart: 5400,
    boxes: [
      { box: "1", amount: 1 },
      { box: "11", code: "E", amount: 750 },
    ],
  }),
];
