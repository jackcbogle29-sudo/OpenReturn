/* What Anselm tells for 2025: the move, the sale of the condo and California's part of each line. */

import type { FactDraft } from "../formTypeSpec.js";

export const answers: FactDraft[] = [
  /*
   * Bought in August 2019 for $189,900 and $3,412.55 of closing costs, with new floors
   * and an air conditioner of $7,940 in 2022. His only home until the move. It sold for
   * under $250,000 and he certified that no gain is taxed, so the title company sent
   * no Form 1099-S.
   */
  [
    "capital_gains",
    "real_estate_sale.thistle-relay",
    {
      description: "5120 Thistle Relay Drive, Unit 118, Austin, TX 78745",
      dateAcquired: "08/16/2019",
      dateSold: "07/18/2025",
      grossProceeds: 246_500,
      basis: 201_252.55,
      sellingExpenses: 14_421.75,
      use: "main_home",
      mainHome: {
        ownershipTestMet: true,
        useTestMet: true,
        excludedGainOnAnotherHomeWithinTwoYears: false,
        depreciationAfterMay1997: 0,
        nonqualifiedUseAfter2008: false,
      },
    },
  ],
  ["health_coverage", "health_coverage.full_year_mec", true],
  ["use_tax", "use_tax.owed_amount", 0],
  ["medical", "medical.expenses_total", 612.4],
  /*
   * The seller's share of the county's 2025 bill, January 1 to July 17. The lines of Schedule A
   * add to the same whole dollars with these cents and without them.
   */
  ["state_local_tax", "state_local_tax.real_estate", 2870.64],
  ["state_local_tax", "state_local_tax.personal_property", 0],
  /* No tax was due to any state for 2024, and none was paid ahead. */
  ["state_local_tax", "state_local_tax.estimated_payments", 0],
  ["state_local_tax", "state_local_tax.prior_year_balance_paid", 0],
  ["misc_deductions", "misc_deductions.investment_fees", 0],
  ["charitable", "charitable.cash", 7200],
  ["charitable", "charitable.noncash", 0],
  ["charitable", "charitable.carryover", 0],
  ["charitable", "charitable.all_to_fifty_percent_organizations", true],
];

/* When he is asked about the home in Texas on the return of 2024. */
export const answersWhenAsked: FactDraft[] = [
  [
    "identity",
    "ca_residency.taxpayer",
    {
      residency: "part_year_resident",
      domicileState: "CA",
      becameResident: { state: "TX", date: "06/14/2025" },
      /* 201 from the move, and four in April to look for a place. */
      daysInCalifornia: 205,
      ownedCaliforniaProperty: false,
    },
  ],
  /*
   * California's part: what he earned or received as a resident, from June 14.
   * - Wages: box 16 of the W-2.
   * - Interest: all of Copperline, and $24.90 of First Prairie.
   * - Dividends: those of June 20, September 19 and December 22.
   * - Sales: the September shares and the fund shares of June 30, each in whole dollars.
   */
  ["state_local_tax", "ca_540nr.california_amount.1a", 89_828.2],
  ["state_local_tax", "ca_540nr.california_amount.2b", 1153.27],
  ["state_local_tax", "ca_540nr.california_amount.3b", 1080.28],
  ["state_local_tax", "ca_540nr.california_amount.7a", 5539],
];
