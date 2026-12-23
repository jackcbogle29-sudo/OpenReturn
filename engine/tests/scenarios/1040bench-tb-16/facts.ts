/* Source: 1040Bench tb-16 (README.md). Document facts copy the PDFs in docs/; answers come from docs/note.txt. */

import { makeW2FactKey, type W2FactValue } from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { fact, taxpayerFacts } from "../../helpers/bench1040.js";

const taxpayer = {
  firstName: "PRIYANKA",
  middleInitial: "V",
  lastName: "DESAI-MORROW",
  ssn: "900-00-2950",
  address: {
    line1: "1201 N GARFIELD ST",
    line2: "APT 914",
    city: "ARLINGTON",
    state: "VA",
    zip: "22201",
  },
};

/* Boxes 1 to 6 of both W-2s, the second one as Form W-2c corrects it. */
const boxes1To6 = {
  box1: 95000,
  box2: 9500,
  box3: 95000,
  box4: 5890,
  box5: 95000,
  box6: 1377.5,
};

const potomac: W2FactValue = {
  employerName: "POTOMAC SIGNAL SYSTEMS INC",
  employerEin: "00-0581145",
  employerAddress: { line1: "8000 TOWERS CRESCENT DR", city: "VIENNA", state: "VA", zip: "22182" },
  employee: taxpayer,
  ...boxes1To6,
  box15: "VA",
  box16: 95000,
  box17: 4620,
};
const ballston: W2FactValue = {
  employerName: "BALLSTON CLOUD SECURITY LLC",
  employerEin: "00-0839012",
  employerAddress: { line1: "4100 N FAIRFAX DR", city: "ARLINGTON", state: "VA", zip: "22203" },
  employee: taxpayer,
  ...boxes1To6,
  box15: "VA",
  box16: 92500, // the W-2c does not correct box 16
  box17: 4510,
};

export const tb16Facts: TaxFactRow[] = [
  ...taxpayerFacts(taxpayer, "06/15/1985"),
  fact("wages", makeW2FactKey("potomac-signal"), potomac, "docs/W2_PotomacSignal_2025.pdf"),
  fact(
    "wages",
    makeW2FactKey("ballston-cloud"),
    ballston,
    "docs/W2_BallstonCloud_2025.pdf; docs/W2c_BallstonCloud_2025.pdf for boxes 1 and 2.",
  ),
];
