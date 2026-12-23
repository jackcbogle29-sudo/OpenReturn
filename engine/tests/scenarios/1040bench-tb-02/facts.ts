/* Source: 1040Bench tb-02 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  BLINDNESS_KEYS,
  QBI_LOSS_CARRYFORWARD_KEY,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  makeK1HoldingFactKey,
  makeMiscIncomeFactKey,
  makeRentalFactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type MiscIncomeFactValue,
  type RentalFactValue,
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
  firstName: "HAROLD",
  middleInitial: "W",
  lastName: "VEENSTRA",
  ssn: "900-00-1208",
  address: { line1: "2215 BRETON RD SE", city: "GRAND RAPIDS", state: "MI", zip: "49506" },
};

const w2: W2FactValue = {
  employerName: "GRAND RIVER TOOL & DIE CO",
  employerEin: "00-0337106",
  employerAddress: { line1: "1120 MONROE AVE NW", city: "GRAND RAPIDS", state: "MI", zip: "49503" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box15: "MI",
  box16: 60000,
  box17: 2550,
  box19: 900,
  box20: "GRAND RAPIDS",
};

const ROYALTY_ID = "kettle-lake-royalty";

const royalty1099: MiscIncomeFactValue = {
  payerName: "KETTLE LAKE PETROLEUM LLC",
  payerTin: "00-0590377",
  rentalPropertyId: ROYALTY_ID,
  box2: 3400,
};

const royalty: RentalFactValue = {
  propertyType: "royalties",
  royaltiesReceived: 3400,
  /* Percentage depletion, 15% of 3,400: the key's treatment. The note does not state it (README). */
  expenses: { depreciationOrDepletion: 510 },
  royaltyActivity: "portfolio",
  qualifiedBusiness: false,
  tradeOrBusiness: false,
};

/* The note does not say how far the taxpayer takes part in the two corporations; no amount here needs it. */
const holding: K1HoldingFactValue = { owner: "taxpayer" };

/* The K-1's statement has a gain on futures contracts and does not call the corporation a trader. */
const commodityHolding: K1HoldingFactValue = { ...holding, tradesFinancialInstruments: false };

export const tb02Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "03/04/1959"),
  fact("identity", BLINDNESS_KEYS.taxpayer, true, NOTE),
  fact("wages", makeW2FactKey("grand-river"), w2, "docs/GrandRiverToolDie_W2_2025.pdf"),
  fact(
    "other",
    makeMiscIncomeFactKey("kettle-lake"),
    royalty1099,
    "docs/KettleLake_1099MISC_2025.pdf",
  ),
  fact("rental", makeRentalFactKey(ROYALTY_ID), royalty, NOTE),
  fact("rental", RENTAL_KEYS.paymentsRequire1099, false, NOTE),
  fact(
    "k1",
    makeSCorporationK1FactKey("veenstra-orchards"),
    soleShareholderK1({
      entityName: "VEENSTRA ORCHARDS INC",
      entityEin: "00-0402556",
      boxes: [{ box: "10", code: "B", amount: 625 }],
    }),
    "docs/VeenstraOrchards_K1_2025.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("veenstra-orchards"), holding, NOTE),
  fact(
    "k1",
    makeSCorporationK1FactKey("lakeshore-commodity"),
    soleShareholderK1({
      entityName: "LAKESHORE COMMODITY HOLDINGS INC",
      entityEin: "00-0881237",
      boxes: [{ box: "10", code: "C", amount: 100 }],
    }),
    "docs/LakeshoreCommodity_K1_2025.pdf",
  ),
  fact("k1", makeK1HoldingFactKey("lakeshore-commodity"), commodityHolding, NOTE),
  fact(
    "other",
    SECTION_1231_KEYS.nonrecapturedLosses,
    0,
    "Not in the note: Form 4797 line 8 asks (README).",
  ),
  fact("other", QBI_LOSS_CARRYFORWARD_KEY, 2500, NOTE),
];
