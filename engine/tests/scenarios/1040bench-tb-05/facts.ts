/* Source: 1040Bench tb-05 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  MORTGAGE_KEYS,
  RENTAL_KEYS,
  STATE_INCOME_TAX_KEYS,
  makeK1HoldingFactKey,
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
  saleFacts,
  soleShareholderK1,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const FORM_1098 = "docs/MidValleyMortgage_1098_2025.pdf";
const NOT_MENTIONED = "None in the note or the documents.";

const taxpayer = {
  firstName: "GWENDOLYN",
  middleInitial: "A",
  lastName: "ACHEBE-LUND",
  ssn: "900-00-6195",
  address: { line1: "1840 FAIRMOUNT HILL DR S", city: "SALEM", state: "OR", zip: "97302" },
};

const w2: W2FactValue = {
  employerName: "WILLAMETTE VALLEY HEALTH PARTNERS",
  employerEin: "00-0644732",
  employerAddress: { line1: "890 OAK ST SE", city: "SALEM", state: "OR", zip: "97301" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "OR",
  box16: 60000,
  box17: 3600,
};

export const tb05Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("willamette-health"), w2, "docs/W2_WillametteValleyHealth_2025.pdf"),
  ...saleFacts(
    "cascadia",
    "docs/Cascadia_Tax_Statement_2025.pdf",
    {
      description: "SILVERTON TIMBER HOLDINGS INC",
      cusip: "999SLV207",
      symbol: "SLVT",
      quantity: 50,
      dateAcquired: "02/01/2025",
      dateSold: "09/15/2025",
      proceeds: 2500,
    },
    [
      { tradeId: "slvt-1", costBasis: 2110 },
      { tradeId: "slvt-2", costBasis: 2090 },
    ],
  ),
  fact("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.shortTerm, 1200, NOTE),
  fact("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, 3000, NOTE),
  fact(
    "k1",
    makeSCorporationK1FactKey("willamette-kiln-works"),
    soleShareholderK1({
      entityName: "WILLAMETTE KILN WORKS INC",
      entityEin: "00-0762193",
      boxes: [
        { box: "1", amount: 4200 },
        { box: "6", amount: 600 },
        { box: "17", code: "A", amount: 600 },
      ],
    }),
    "docs/WillametteKilnWorks_K1_2025.pdf",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey("willamette-kiln-works"),
    { materiallyParticipated: true, carriedLosses: {} } satisfies K1HoldingFactValue,
    NOTE,
  ),
  /* The K-1's royalties are in Schedule E Part I, whose line A asks. */
  fact("rental", RENTAL_KEYS.paymentsRequire1099, false, NOT_MENTIONED),
  fact("mortgage", MORTGAGE_KEYS.interestForm1098, 14000, `${FORM_1098} (box 1).`),
  fact("mortgage", MORTGAGE_KEYS.outstandingPrincipalForm1098, 250000, `${FORM_1098} (box 2).`),
  fact("mortgage", MORTGAGE_KEYS.originationDateForm1098, "05/01/2019", `${FORM_1098} (box 3).`),
  fact("state_local_tax", "state_local_tax.real_estate", 6000, `${FORM_1098} (box 10).`),
  fact("state_local_tax", STATE_INCOME_TAX_KEYS.priorYearBalancePaid, 5400, NOTE),
  fact("state_local_tax", STATE_INCOME_TAX_KEYS.estimatedPayments, 0, NOTE),
  fact("state_local_tax", "state_local_tax.personal_property", 0, NOT_MENTIONED),
  fact("medical", "medical.expenses_total", 20000, NOTE),
  fact("charitable", "charitable.cash", 0, NOT_MENTIONED),
  fact("charitable", "charitable.noncash", 0, NOT_MENTIONED),
  fact("charitable", "charitable.carryover", 0, NOT_MENTIONED),
];
