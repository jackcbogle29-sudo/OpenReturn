import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const finch = ownIssuer(14, 1, {
  id: "palmetto-finch",
  name: "Palmetto Finch Credit Union",
  street: "915 Sabal Thimble Street",
  city: "Gainesville",
  state: "FL",
  zip: "32608",
  phone: "352-555-0161",
});
const thistlemark = ownIssuer(14, 2, {
  id: "thistlemark",
  name: "Thistlemark Life Insurance Company",
  street: "4400 Annuity Mill Road",
  city: "Columbus",
  state: "OH",
  zip: "43219",
  phone: "614-555-0162",
});
/* The taxpayer's mother. His sister closed the estate. */
const estateOfHesper = ownIssuer(14, 3, {
  id: "estate-of-hesper",
  name: "Estate of Hesper Wyndlemoor",
  street: "2208 Quillback Terrace",
  city: "Ocala",
  state: "FL",
  zip: "34471",
  phone: "352-555-0163",
});
/* His wife. He is the personal representative, so the address is his own. */
const estateOfLorelle = ownIssuer(14, 4, {
  id: "estate-of-lorelle",
  name: "Estate of Lorelle Wyndlemoor",
  street: "4117 Heron Satchel Lane",
  city: "Gainesville",
  state: "FL",
  zip: "32605",
  phone: "352-555-0164",
});

export const wyndlemoor = defineFamily(
  {
    name: "wyndlemoor",
    number: 14,
    story:
      "A college registrar in Gainesville lost his wife in September 2024 and is raising their daughter of 12: a joint return last year, a qualifying surviving spouse this year. Her disability benefits ended with her, and what Social Security pays now is the daughter's, and he saves it for her. Two estates closed, his mother's in 2024 and his wife's in 2025, and he draws on an IRA that he inherited from his mother.",
    taxpayer: {
      first: "Emeric",
      last: "Wyndlemoor",
      dob: "02/26/1976",
      occupation: "College registrar",
    },
    /* Died on September 17, 2024. */
    spouse: {
      first: "Lorelle",
      last: "Wyndlemoor",
      dob: "11/08/1977",
      occupation: "Disabled",
    },
    /* After school she is with her aunt, who takes no money for it. */
    dependents: [
      { first: "Tamsin", last: "Wyndlemoor", dob: "05/11/2013", relationship: "Daughter" },
    ],
    phone: "352-555-0165",
    address: {
      street: "4117 Heron Satchel Lane",
      city: "Gainesville",
      state: "FL",
      zip: "32605",
      county: "Alachua",
    },
    filingStatus: {
      lastYear: "married_filing_jointly",
      thisYear: "qualifying_surviving_spouse",
    },
    sources: [
      /*
       * 26 pay periods of $2,910.00, then of $3,000.00. The health plan covered three until
       * September 2024. The college's plan is a 403(b): box 12 code E.
       */
      source("w-2", "wexcombe", {
        lastYear: {
          ...pay("lastYear", { gross: 75_660, pretax: 5043.25, deferred: 2269.8 }),
          box12: [
            { code: "E", amount: 2269.8 },
            { code: "DD", amount: 21_106.8 },
          ],
          box2: 2233.92,
        },
        thisYear: {
          ...pay("thisYear", { gross: 78_000, pretax: 3698.5, deferred: 3900 }),
          box12: [
            { code: "E", amount: 3900 },
            { code: "DD", amount: 12_870 },
          ],
          box2: 2371.2,
        },
      }),
      /* Nine payments of $2,104.00, the last for August. None is due for the month of death. */
      source(
        "ssa-1099",
        "ssa",
        { lastYear: { box3: 18_936, box4: 0, box5: 18_936, box6: 1893.6 } },
        { to: "spouse", quality: "fax" },
      ),
      /*
       * A surviving child has 75% of the parent's benefit: twelve of $1,617.00. It is the child's own
       * income. Money that is saved is not support, so she does not pay for half of her own, and he
       * can claim her (Pub. 501, "Support Test").
       */
      source(
        "ssa-1099",
        "ssa",
        { thisYear: { box3: 19_404, box4: 0, box5: 19_404, box6: 0, onRecordOf: "spouse" } },
        { id: "ssa-tamsin", to: "Tamsin", noFacts: true },
      ),
      /* The mother died in 2023, at 79: a payment each year, and the rest by the end of 2033. */
      source(
        "1099-r",
        "ashlarton",
        {
          both: {
            box2b: { taxableAmountNotDetermined: true },
            box7: "4",
            box7IraSepSimple: true,
          },
          lastYear: { box1: 4512.77, box2a: 4512.77, box4: 451.28 },
          thisYear: {
            box1: 11_840.55,
            box2a: 11_840.55,
            box4: 2368.11,
            /* Lorelle's plan at her last job, moved whole into his own IRA in March. */
            more: [
              {
                box1: 38_912.6,
                box2a: 0,
                box2b: { totalDistribution: true },
                box7: "4G",
                box7IraSepSimple: false,
              },
            ],
          },
        },
        { layout: "custodian" },
      ),
      source(
        "k-1-1041",
        estateOfHesper,
        {
          lastYear: {
            isEstate: true,
            finalYearOfEntity: true,
            finalK1: true,
            boxes: [
              { box: "1", amount: 412 },
              { box: "2a", amount: 1106 },
              { box: "2b", amount: 874 },
              { box: "4a", amount: 2310 },
            ],
          },
        },
        { quality: "scan" },
      ),
      source(
        "k-1-1041",
        estateOfLorelle,
        {
          thisYear: {
            isEstate: true,
            finalYearOfEntity: true,
            finalK1: true,
            boxes: [
              { box: "1", amount: 118 },
              { box: "5", amount: 4270 },
            ],
          },
        },
        { quality: "scan" },
      ),
      /* The insurance paid off the house, and $110,000 of it went into a certificate on November 22, 2024. */
      source(
        "1099-int",
        finch,
        {
          lastYear: {
            box1: 650.22,
            accounts: [
              { accountNumber: "****2207", description: "Share savings", box1: 168.31 },
              { accountNumber: "****2260", description: "12-month certificate", box1: 481.91 },
            ],
          },
          thisYear: {
            box1: 4628.93,
            accounts: [
              { accountNumber: "****2207", description: "Share savings", box1: 131.74 },
              { accountNumber: "****2260", description: "12-month certificate", box1: 4497.19 },
            ],
          },
        },
        { layout: "letter" },
      ),
      /* What the insurer owed for the weeks between the death and the check. */
      source("1099-int", thistlemark, { lastYear: { box1: 741.9 } }),
      /* The shares that his mother's estate handed over in May 2024. */
      source("1099-div", "vellacott", {
        lastYear: { box1a: 604.17, box1b: 604.17 },
        thisYear: { box1a: 1083.46, box1b: 1083.46 },
      }),
    ],
    answers: [["k1", "k1.holding.estate-of-lorelle-wyndlemoor", { owner: "taxpayer" }]],
    lastYear: {
      copiesInPacket: true,
      k1s: { "estate-of-hesper": { finalInPriorYear: true } },
      form1040: {
        line1z: 68_347,
        line2b: 1804,
        line3a: 1478,
        line3b: 1710,
        line4b: 4513,
        line6a: 18_936,
        line6b: 16_096,
        line7: 2310,
        line9: 94_780,
        line11: 94_780,
        line12: 29_200,
        line15: 65_580,
        line16: 6949,
        line19: 2000,
        line22: 4949,
        line24: 4949,
        line25d: 4579,
        line37: 370,
      },
      scheduleD: { line15: 2310, line16: 2310 },
    },
  },
  expected,
  lastYearCheck,
);
