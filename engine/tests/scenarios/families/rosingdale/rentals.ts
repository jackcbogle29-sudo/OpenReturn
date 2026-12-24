/* The two rentals of 2025: what the Rosingdales say of each, and the sale of the house. */

import type { FactDraft } from "../formTypeSpec.js";

/* Held by both, run through a manager, with the repairs and the tenants decided by them. */
const both = {
  owner: "joint",
  personalUseDays: 0,
  averageCustomerUseDays: 365,
  activeParticipation: true,
  activeParticipationWhenLossArose: true,
  materiallyParticipated: false,
  allInvestmentAtRisk: true,
  qualifiedBusiness: false,
} as const;

/*
 * Bought in October 2019 for $187,400, $28,100 of it the land. Two units at $1,040
 * a month, one of them empty in March. $159,300 over 27.5 years is $5,792.73.
 */
const duplexWith = (priorYearUnallowedLoss: number): FactDraft => [
  "rental",
  "rental.property.sandplum",
  {
    ...both,
    propertyType: "multi_family",
    address: { street: "2216 & 2218 Sandplum Trace", city: "Abilene", state: "TX", zip: "79603" },
    fairRentalDays: 365,
    rentsReceived: 23_920,
    expenses: {
      advertising: 85,
      insurance: 3655.2,
      managementFees: 1913.6,
      mortgageInterest: 5894.44,
      repairs: 1846.31,
      taxes: 4712.9,
      utilities: 918.45,
    },
    depreciation: {
      priorYearMacrs: 5792.73,
      assets: [
        {
          description: "Heat pump, unit 2218",
          placedInService: "2025-06-20",
          cost: 8240,
          recoveryClass: "residential_rental",
          method: "SL",
          convention: "MM",
        },
        {
          description: "Range and refrigerator, unit 2218",
          placedInService: "2025-04-04",
          cost: 1912.44,
          recoveryClass: "5_year",
          method: "200DB",
          convention: "HY",
          acquiredAfterJanuary19: true,
        },
      ],
    },
    priorYearUnallowedLoss,
  },
];

/* "We have never been able to use a loss on it", so they said there was none to carry. */
export const duplex = duplexWith(0);

const FORM_1099_S = "payer.keystile-title-escrow-co.1099s.0994-108281";
const HOUSE = "731 Juneberry Lane, Abilene, TX 79605";
const sale = {
  dateAcquired: "2016-03-11",
  dateSold: "2025-08-14",
  form1099SKey: FORM_1099_S,
  rentalId: "juneberry",
};

/*
 * The house: $136,480 in March 2016, paid with what an aunt of Garrick's left him,
 * $19,800 of it the land. Rented from April 1, 2016 until the tenant left on June 30, 2025.
 * Then it was painted and stood empty, up for rent or for sale, until it sold for $189,500,
 * $26,500 of it the land by the county's own shares. Its costs and depreciation run to that
 * day only because it was still up for rent (Pub. 527, "Vacant while listed for sale").
 *
 * Depreciation, straight line over 27.5 years from the middle of the month:
 * - the house, $116,680: 3,005.39 in 2016, 8 years of 4,242.91, 2,651.82 to the
 *   middle of August 2025 = 39,600.49;
 * - the air conditioning of June 2021, $8,460: 166.64, 3 years of 307.64, 192.27 = 1,281.83.
 */
export const answersWhenAsked: FactDraft[] = [
  duplexWith(8127),
  [
    "rental",
    "rental.property.juneberry",
    {
      ...both,
      propertyType: "single_family",
      address: { street: "731 Juneberry Lane", city: "Abilene", state: "TX", zip: "79605" },
      fairRentalDays: 181,
      rentsReceived: 8310,
      expenses: {
        cleaningAndMaintenance: 640,
        insurance: 1987.5,
        managementFees: 664.8,
        repairs: 3872.16,
        taxes: 2064.71,
        utilities: 311.08,
      },
      depreciation: { priorYearMacrs: 2844.09, assets: [] },
      priorYearUnallowedLoss: 10_486,
      disposedOfEntirely: true,
    },
  ],
  /* The commission, a title policy and fees were $11,937.46, shared by the two prices. */
  [
    "other",
    "business_property_sale.juneberry-house",
    {
      ...sale,
      description: `House, ${HOUSE}`,
      kind: "section_1250",
      residentialRental: true,
      grossSalesPrice: 163_000,
      costOrOtherBasis: 125_140,
      depreciationAllowed: 40_882.32,
      expenseOfSale: 10_268.1,
    },
  ],
  [
    "other",
    "business_property_sale.juneberry-land",
    {
      ...sale,
      description: `Land, ${HOUSE}`,
      kind: "land",
      grossSalesPrice: 26_500,
      costOrOtherBasis: 19_800,
      expenseOfSale: 1669.36,
    },
  ],
  ["other", "business_property_sale.nonrecaptured_section_1231_losses", 0],
  /* "Garrick's sister keeps books, and told us to send the IRS something." */
  ["estimated_payments", "estimated_tax.payment.2025-q3", { date: "2025-09-12", amount: 6000 }],
];
