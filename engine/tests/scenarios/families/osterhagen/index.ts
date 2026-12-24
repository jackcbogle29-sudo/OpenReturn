import { roundDollars } from "../../../../src/money.js";
import { defineFamily } from "../defineFamily.js";
import { source, type ByYear, type Source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";
import { HACKBERRY, MOCKERNUT, ownersYear, royaltyProperty, TULLIS } from "./royalties.js";

const COOPERATIVE = ownIssuer(22, 1, {
  id: "twin-mesquites",
  name: "Twin Mesquites Electric Cooperative Inc.",
  street: "2750 Substation Lark Road",
  city: "San Angelo",
  state: "TX",
  zip: "76905",
  phone: "325-555-0171",
});
const PENSION_PLAN = ownIssuer(22, 2, {
  id: "caliche-bend-plan",
  name: "Caliche Bend Pipeline Retirement Plan",
  street: "1400 Pigging Station Drive",
  city: "Midland",
  state: "TX",
  zip: "79701",
  phone: "432-555-0172",
});
const CASINO = ownIssuer(22, 3, {
  id: "tumbling-ace",
  name: "Tumbling Ace Hotel & Casino LLC",
  street: "3990 Rowel Spur Avenue",
  city: "Las Vegas",
  state: "NV",
  zip: "89103",
  phone: "702-555-0173",
});

/* One operator's Form 1099-MISC for one interest: box 2 is the owner's part of the sales. */
const royalties = (
  operator: "brackenhall" | "sorrel-fork" | "dunmere",
  interest: typeof MOCKERNUT,
  rentalPropertyId: string,
  options: { late?: boolean; printedAs?: Partial<ByYear<string>> } = {},
): Source =>
  source(
    "1099-misc",
    operator,
    {
      both: { rentalPropertyId },
      lastYear: { box2: ownersYear(interest, interest.lastYear).gross },
      thisYear: { box2: ownersYear(interest, interest.thisYear).gross },
    },
    { ...options, quality: "scan" },
  );

/* A royalty as last year's Schedule E prints it: the lease has no street. Line 18 holds the depletion. */
const royalty2024 = (interest: typeof MOCKERNUT) => ({
  description: interest.address.street,
  propertyType: "royalties",
  priorYearDepreciation: roundDollars(ownersYear(interest, interest.lastYear).depletion),
});

export const osterhagen = defineFamily(
  {
    name: "osterhagen",
    number: 22,
    story:
      "A West Texas couple, 64 and 60: his pipeline pension, her job at the electric cooperative, his grandfather's minerals under three oil leases, a share of the wheat on one farm and the grass rent of another. Lower oil prices and declining wells cut the royalties by a quarter, and she won a trifecta in Las Vegas in December. The smallest operator's form has not come, and nobody mentions the grass rent, which a neighbor pays by check and no form shows.",
    taxpayer: {
      first: "Royce",
      last: "Osterhagen",
      dob: "03/27/1961",
      occupation: "Retired",
    },
    spouse: {
      first: "Loretta",
      last: "Osterhagen",
      dob: "09/08/1965",
      occupation: "Office manager",
    },
    phone: "325-555-0177",
    address: {
      street: "4418 Sotol Bridle Road",
      city: "San Angelo",
      state: "TX",
      zip: "76904",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /* 26 paydays of $3,630.00, then of $3,746.16. She raised her 401(k) from 7% to 8%. */
      source(
        "w-2",
        COOPERATIVE,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 94_380,
              pretax: 2964,
              deferred: 6606.6,
              healthPlanCost: 18_240,
            }),
            box2: 6208.8,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 97_400.16,
              pretax: 3120,
              deferred: 7792.01,
              healthPlanCost: 19_310,
            }),
            box2: 6301.62,
          },
        },
        { layout: "irs", to: "spouse" },
      ),
      /* $3,140.00 a month for life. Tax by his Form W-4P and $200 more. */
      source(
        "1099-r",
        PENSION_PLAN,
        {
          both: { box1: 37_680, box2a: 37_680, box7: "7", box7IraSepSimple: false },
          lastYear: { box4: 3248.04 },
          thisYear: { box4: 3168 },
        },
        { layout: "irs" },
      ),
      royalties("brackenhall", MOCKERNUT, "mockernut", {
        printedAs: { lastYear: "BRACKENHALL ENERGY" },
      }),
      royalties("sorrel-fork", TULLIS, "tullis-draw"),
      /* It mails its forms in March, after the first reminder. */
      royalties("dunmere", HACKBERRY, "hackberry-flat", { late: true }),
      /* A $2 trifecta at the race book on the Saturday of the rodeo finals. Over $5,000 at more than 300 to 1: 24% is taken. */
      source(
        "w-2g",
        CASINO,
        {
          thisYear: {
            box1: 7412.2,
            box2: "12/06/2025",
            box3: "Horse race - trifecta",
            box4: 1778.93,
          },
        },
        { to: "spouse", quality: "fuzzy" },
      ),
      /* Their savings, about $30,000 until the insulation of October 2024 was paid out of them. */
      source(
        "1099-int",
        "first-prairie",
        { lastYear: { box1: 1052.04 }, thisYear: { box1: 902.17 } },
        { to: "joint", printedAs: { lastYear: "FIRST PRAIRIE BANK, N.A." } },
      ),
    ],
    answers: [
      ["rental", "rental.property.mockernut", royaltyProperty(MOCKERNUT)],
      ["rental", "rental.property.tullis-draw", royaltyProperty(TULLIS)],
      /*
       * 118 acres near Ballinger, farmed by a tenant for two thirds of the crop:
       * 2,265.6 bushels of wheat, 755.2 of them his at $4.98. He pays a third of
       * the fertilizer and settles with the tenant what is planted.
       */
      [
        "rental",
        "farm_rental.ballinger-wheat",
        {
          owner: "taxpayer",
          farmName: "Wheat farm, Ballinger, TX",
          activelyParticipated: true,
          productionIncome: 3760.9,
          expenses: { fertilizersAndLime: 588.4, insurance: 214, taxes: 306.12 },
          allInvestmentAtRisk: true,
          qualifiedBusiness: false,
        },
      ],
      ["rental", "rental.payments_require_1099", false],
      ["rental", "rental.real_estate_professional", false],
      /* The accountant cut them from $2,500 a quarter when the oil price fell. */
      ["estimated_payments", "estimated_tax.payment.q1", { date: "2025-04-15", amount: 2000 }],
      ["estimated_payments", "estimated_tax.payment.q2", { date: "2025-06-16", amount: 2000 }],
      ["estimated_payments", "estimated_tax.payment.q3", { date: "2025-09-15", amount: 2000 }],
      ["estimated_payments", "estimated_tax.payment.q4", { date: "2026-01-15", amount: 2000 }],
    ],
    answersWhenAsked: [
      ["rental", "rental.property.hackberry-flat", royaltyProperty(HACKBERRY)],
      /*
       * One section of grass near Robert Lee: 640 acres at $9.25, paid each
       * January. A flat rent in cash goes on Schedule E, not on Form 4835
       * (irs-4835-inst-2025::sec::purpose-of-form::b02).
       */
      [
        "rental",
        "rental.property.gourd-windmill",
        {
          owner: "spouse",
          propertyType: "land",
          address: {
            street: "1180 Gourd Windmill Road",
            city: "Robert Lee",
            state: "TX",
            zip: "76945",
          },
          fairRentalDays: 365,
          personalUseDays: 0,
          rentsReceived: 5920,
          expenses: { insurance: 402, repairs: 268.5, taxes: 634.18 },
          activeParticipation: true,
          allInvestmentAtRisk: true,
          qualifiedBusiness: false,
        },
      ],
    ],
    /* No activity has a loss. */
    decisions: { "decisions.scope.must_file_8582": false },
    lastYear: {
      form1040: {
        line1z: 84_809,
        line2b: 1052,
        line5b: 37_680,
        line8: 54_091,
        line9: 177_632,
        line11: 177_632,
        line12: 29_200,
        line15: 148_432,
        line16: 22_761,
        line20: 1200,
        line22: 21_561,
        line24: 21_561,
        line25d: 9457,
        line26: 10_000,
        line37: 2104,
      },
      /*
       * The royalties: 25,874 + 18,323 + 1,976. The grass at $9.00 an acre: 5,760
       * less 612 of tax, 385 of insurance and 1,140 for a water gap that the May
       * flood took out. The wheat, Form 4835: 967.6 bushels at $5.62 make 5,438,
       * less 640 of fertilizer, 205 of insurance and 298 of tax.
       */
      schedule1: { line5: 54_091, line10: 54_091 },
      /* Insulation of the attic, October 2024: 30% of $4,310 of material (its labor does not count), $1,200 at most (Form 5695). */
      schedule3: { line8: 1200 },
      /* Schedule E, Part I. The wheat farm is on Form 4835, whose name the app does not keep. */
      rentals: [
        royalty2024(MOCKERNUT),
        royalty2024(TULLIS),
        royalty2024(HACKBERRY),
        {
          description: "640 acres of pasture",
          address: "1180 Gourd Windmill Rd, Robert Lee, TX 76945",
          propertyType: "land",
        },
      ],
    },
  },
  expected,
  lastYearCheck,
);
