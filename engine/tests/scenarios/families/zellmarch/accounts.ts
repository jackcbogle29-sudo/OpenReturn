/*
 * Where the money of the practice sits. The two sold it in 2022 and keep each
 * bank under the $250,000 that is insured for each owner, so there are many
 * banks, and accounts in his name, in hers and in both. A one-year certificate paid
 * about 5% in 2024 and 4.1% in 2025. A longer one, his at First Prairie and both at
 * Sandhopper, keeps its rate and earns a little more each year.
 */

import { roundToPlaces, sum } from "../../../../src/money.js";
import { source, type Source } from "../family.js";
import { ownIssuer } from "../issuers.js";

const GULF_HERON = ownIssuer(24, 1, {
  id: "gulf-heron",
  name: "Gulf Heron Community Bank",
  street: "210 Shell Ledger Street",
  city: "Texas City",
  state: "TX",
  zip: "77590",
  phone: "409-555-0181",
});
const PENNYWHISTLE = ownIssuer(24, 2, {
  id: "pennywhistle",
  name: "Pennywhistle Direct Bank",
  street: "4 Tin Whistle Plaza, Suite 900",
  city: "Sioux Falls",
  state: "SD",
  zip: "57104",
  phone: "605-555-0182",
  spellings: ["PENNYWHISTLE DIRECT BANK, N.A."],
});
const SANDHOPPER = ownIssuer(24, 3, {
  id: "sandhopper",
  name: "Sandhopper Federal Credit Union",
  street: "1515 Jetty Clover Road",
  city: "La Marque",
  state: "TX",
  zip: "77568",
  phone: "409-555-0183",
  spellings: ["SANDHOPPER FCU"],
});

/* One account of a letter: its last digits, its name, and the interest of 2024 and 2025. */
type Account = [digits: string, description: string, lastYear: number, thisYear: number];

/* The boxes of a letter are the sums of its accounts. */
function lettersOf(rows: Account[]) {
  const letter = (year: 2 | 3) => ({
    box1: roundToPlaces(sum(...rows.map((row) => row[year])), 2),
    accounts: rows.map((row) => ({
      accountNumber: `****${row[0]}`,
      description: row[1],
      box1: row[year],
    })),
  });
  return { lastYear: letter(2), thisYear: letter(3) };
}

export const BANKS: Source[] = [
  source(
    "1099-int",
    "first-prairie",
    lettersOf([
      ["3302", "12-Month Certificate", 7574.88, 6460.11],
      ["3319", "9-Month Certificate", 1951.2, 1612.05],
      ["0047", "Interest Checking", 17.92, 19.83],
    ]),
    { layout: "letter", to: "joint", printedAs: { lastYear: "FIRST PRAIRIE BANK, N.A." } },
  ),
  source(
    "1099-int",
    "first-prairie",
    { lastYear: { box1: 1623.37 }, thisYear: { box1: 1688.3 } },
    {
      id: "first-prairie-conrad",
      layout: "irs",
      printedAs: { lastYear: "FIRST PRAIRIE BANK, N.A." },
    },
  ),
  source(
    "1099-int",
    "alderstone",
    { lastYear: { box1: 7262.5 }, thisYear: { box1: 5935.4 } },
    {
      layout: "irs",
      to: "joint",
      printedAs: { thisYear: "ALDERSTONE NATIONAL BANK, N.A." },
      quality: "scan",
    },
  ),
  source(
    "1099-int",
    "alderstone",
    { lastYear: { box1: 1918.34 }, thisYear: { box1: 1540.06 } },
    {
      id: "alderstone-beatrix",
      layout: "irs",
      to: "spouse",
      printedAs: { thisYear: "ALDERSTONE NATIONAL BANK, N.A." },
    },
  ),
  /*
   * Another bank with nearly the same name. $181,240 at 5% came due on March 3, 2025. They took
   * $101,000 out: $71,000 for Juniper Flat and the rest for their son's first house.
   */
  source(
    "1099-int",
    "alderstone-prairie-city",
    { lastYear: { box1: 8630.48 }, thisYear: { box1: 4120.88 } },
    { layout: "irs", to: "joint", quality: "scan" },
  ),
  source(
    "1099-int",
    "copperline",
    lettersOf([
      ["8811", "Money Market", 5012.44, 3987.2],
      ["8829", "Statement Savings", 301.14, 303.55],
    ]),
    { layout: "letter", to: "joint" },
  ),
  source(
    "1099-int",
    "copperline",
    { lastYear: { box1: 1203.15 }, thisYear: { box1: 967.42 } },
    { id: "copperline-beatrix", layout: "irs", to: "spouse", quality: "fax" },
  ),
  /* One account: Kestrel Row took the bank over in March 2025. The account kept its number, and the payer has another tax ID. */
  source(
    "1099-int",
    "marshgate",
    {
      lastYear: {
        box1: 6204.18,
        accounts: [
          { accountNumber: "****4417", description: "18-Month Certificate", box1: 6204.18 },
        ],
      },
    },
    { layout: "letter", to: "joint", printedAs: { lastYear: "MARSHGATE SAVINGS BANK, FSB" } },
  ),
  source(
    "1099-int",
    "kestrel-row",
    {
      thisYear: {
        box1: 5008.93,
        accounts: [
          { accountNumber: "****4417", description: "18-Month Certificate", box1: 5008.93 },
        ],
      },
    },
    { layout: "letter", to: "joint" },
  ),
  /* It put its forms online in January and mailed nothing. */
  source(
    "1099-int",
    GULF_HERON,
    { lastYear: { box1: 6812.4 }, thisYear: { box1: 5610.25 } },
    { layout: "irs", to: "joint", late: true },
  ),
  /* His has $300 for opening it in 2024. */
  source(
    "1099-int",
    PENNYWHISTLE,
    { lastYear: { box1: 2951.66 }, thisYear: { box1: 2240.17 } },
    { layout: "irs", quality: "scan", printedAs: { thisYear: "PENNYWHISTLE DIRECT BANK, N.A." } },
  ),
  source(
    "1099-int",
    PENNYWHISTLE,
    { lastYear: { box1: 2650.02 }, thisYear: { box1: 2236.91 } },
    {
      id: "pennywhistle-beatrix",
      layout: "irs",
      to: "spouse",
      quality: "scan",
      printedAs: { thisYear: "PENNYWHISTLE DIRECT BANK, N.A." },
    },
  ),
  source(
    "1099-int",
    SANDHOPPER,
    lettersOf([
      ["6120", "Share Savings", 32.41, 33.08],
      ["6138", "24-Month Share Certificate", 1409.55, 1464.52],
    ]),
    { layout: "letter", printedAs: { thisYear: "SANDHOPPER FCU" } },
  ),
  source(
    "1099-int",
    SANDHOPPER,
    { lastYear: { box1: 1301.93 }, thisYear: { box1: 1352.71 } },
    {
      id: "sandhopper-beatrix",
      layout: "letter",
      to: "spouse",
      printedAs: { thisYear: "SANDHOPPER FCU" },
    },
  ),
  /* The savings account beside a health savings account, closed on January 8, 2025. */
  source("1099-int", "clearfern", { lastYear: { box1: 12.63 } }, { layout: "irs" }),
  /* Two new accounts of March 2025, $35,500 each, with $250 for opening it. */
  source(
    "1099-int",
    "juniper-flat",
    { thisYear: { box1: 1406.3 } },
    { id: "juniper-flat-conrad", layout: "irs" },
  ),
  source(
    "1099-int",
    "juniper-flat",
    { thisYear: { box1: 1393.77 } },
    { id: "juniper-flat-beatrix", layout: "irs", to: "spouse" },
  ),
];
