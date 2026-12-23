/* Source: 1040Bench tb-01 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  makeDividendFactKey,
  makeIsoExerciseFactKey,
  makeReportedBasisFactKey,
  makeW2FactKey,
  type DividendFactValue,
  type IsoExerciseFactValue,
  type TradeFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import {
  NOTE,
  W2_BOXES_1_TO_6,
  fact,
  hsaFacts,
  isoAnswerFacts,
  saleFacts,
  taxpayerFacts,
} from "../../helpers/bench1040.js";

const LINDENWOOD = "docs/Lindenwood_1099_Consolidated_2025.pdf";

const taxpayer = {
  firstName: "MARGUERITE",
  middleInitial: "E",
  lastName: "LINDAHL-OSEI",
  ssn: "900-00-6618",
  address: { line1: "4127 BRYANT AVE S", city: "MINNEAPOLIS", state: "MN", zip: "55409" },
};

const w2: W2FactValue = {
  employerName: "NORTH STAR GENOMICS INC",
  employerEin: "00-0718340",
  employerAddress: { line1: "2001 KILLEBREW DR", city: "BLOOMINGTON", state: "MN", zip: "55425" },
  employee: taxpayer,
  ...W2_BOXES_1_TO_6,
  box12: [{ code: "W", amount: 3000 }],
  box15: "MN",
  box16: 60000,
  box17: 3390,
};

/* Boxes 2e and 2f (section 897) are parts of boxes 1a and 2a; the fact has no field for them. */
const lindenwoodDividends: DividendFactValue = {
  payerName: "LINDENWOOD SECURITIES CORP",
  payerTin: "00-0510348",
  box1a: 1000,
  box1b: 800,
  box2a: 300,
};
const northwoodsDividends: DividendFactValue = {
  payerName: "NORTHWOODS REIT INCOME FUND",
  payerTin: "00-0846631",
  box1a: 1200,
  box1b: 1000,
  box5: 300,
};
const prairieCrestDividends: DividendFactValue = {
  payerName: "PRAIRIE CREST FUNDS",
  payerTin: "00-0688152",
  box1a: 1200,
  box1b: 1000,
  box2a: 7500,
};

/* In the statement's order. The first and the fourth are wash sales (box 1g). */
const lindenwoodLots: Array<Omit<TradeFactValue, "dateSold">> = [
  {
    tradeId: "bwoi-1",
    description: "BOUNDARY WATERS OUTFITTERS INC",
    cusip: "999BWO108",
    symbol: "BWOI",
    quantity: 150,
    dateAcquired: "03/10/2025",
    proceeds: 12000,
    costBasis: 13500,
    adjustmentCode: "W",
    adjustmentAmount: 600,
  },
  {
    tradeId: "bwoi-2",
    description: "BOUNDARY WATERS OUTFITTERS INC",
    cusip: "999BWO108",
    symbol: "BWOI",
    quantity: 80,
    dateAcquired: "01/06/2025",
    proceeds: 6000,
    costBasis: 4500,
  },
  {
    tradeId: "nprc",
    description: "NORTHERN PLAINS RAIL CORP",
    cusip: "999NPR203",
    symbol: "NPRC",
    quantity: 220,
    dateAcquired: "05/14/2019",
    proceeds: 20000,
    costBasis: 11000,
  },
  {
    tradeId: "hrtl",
    description: "HEARTLAND REIT INC COM",
    cusip: "999HRT118",
    symbol: "HRTL",
    quantity: 120,
    dateAcquired: "08/02/2021",
    proceeds: 3000,
    costBasis: 4000,
    adjustmentCode: "W",
    adjustmentAmount: 400,
  },
  /* A noncovered lot: the note gives the date, and the basis as a fact of its own. */
  {
    tradeId: "sptc",
    description: "SUPERIOR TIMBER CO",
    cusip: "999SPT407",
    symbol: "SPTC",
    quantity: 400,
    dateAcquired: "11/30/2012",
    proceeds: 8000,
  },
];

const isoExercise: IsoExerciseFactValue = {
  employerName: "NORTH STAR GENOMICS INC",
  employerTin: "00-0718340",
  box1: "04/19/2021",
  box2: "09/08/2025",
  box3: 9,
  box4: 69,
  box5: 2500,
};

export const tb01Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("north-star"), w2, "docs/NorthStarGenomics_W2_2025.pdf"),
  fact("investment_income", makeDividendFactKey("lindenwood"), lindenwoodDividends, LINDENWOOD),
  fact(
    "investment_income",
    makeDividendFactKey("northwoods-reit"),
    northwoodsDividends,
    "docs/NorthwoodsREIT_1099DIV_2025.pdf",
  ),
  fact(
    "investment_income",
    makeDividendFactKey("prairie-crest"),
    prairieCrestDividends,
    "docs/PrairieCrestFunds_1099DIV_2025.pdf",
  ),
  ...saleFacts("lindenwood", LINDENWOOD, { dateSold: "10/20/2025" }, lindenwoodLots),
  fact("capital_gains", makeReportedBasisFactKey("lindenwood", "sptc"), 5200, NOTE),
  ...saleFacts("coinvale", "docs/Coinvale_1099DA_2025.pdf", { dateSold: "07/01/2025" }, [
    /* No dot in the trade id: the engine does not read a key with "0.75" in it (README). */
    {
      tradeId: "mrdn",
      description: "MERIDIAN TOKEN",
      symbol: "MRDN",
      quantity: 0.75,
      dateAcquired: "03/2022",
      proceeds: 5000,
    },
  ]),
  fact("capital_gains", makeReportedBasisFactKey("coinvale", "mrdn"), 3200, NOTE),
  fact("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.shortTerm, 1200, NOTE),
  fact("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, 3000, NOTE),
  ...hsaFacts(
    "boreal",
    { payerName: "BOREAL HEALTH SAVINGS BANK", payerTin: "00-0241169" },
    "docs/Boreal_HSA_1099SA_2025.pdf",
  ),
  fact(
    "other",
    makeIsoExerciseFactKey("north-star", "2025-09-08"),
    isoExercise,
    "docs/NorthStarGenomics_3921_2025.pdf",
  ),
  ...isoAnswerFacts,
];
