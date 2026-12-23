/*
 * The three royalty interests, from the operators' check stubs. A check pays for
 * oil of two months before, so a year's checks cover November to October.
 * Oil sold for about $10 a barrel less in 2025, and every well makes less each year.
 */

import type { RentalFactValue } from "../../../../src/facts/index.js";
import { roundToPlaces, sum } from "../../../../src/money.js";
import type { ByYear } from "../family.js";

/** What the whole lease sold in a year's checks, and the average price. */
interface Sold {
  volume: number;
  price: number;
}
interface Checks {
  oil: Sold; // barrels
  gas?: Sold; // thousand cubic feet, after the liquids are taken out
  liquids?: Sold; // barrels
  /** What the operator takes off for gathering and processing: a rate on the gas at the well. */
  deducts?: Sold;
  /** The county's tax on the interest itself, billed to the owner. */
  countyTax: number;
}

interface Interest extends ByYear<Checks> {
  address: NonNullable<RentalFactValue["address"]>;
  decimal: number;
}

/* Texas production tax: 4.6% of oil, 7.5% of gas and its liquids after the cost of marketing them. */
const [OIL_TAX, GAS_TAX] = [0.046, 0.075];
/* Percentage depletion of a royalty owner (section 613A(c)), on the value at the well (Reg. 1.613-3). */
const DEPLETION = 0.15;

/** An owner's year: box 2 of Form 1099-MISC is before any tax or deduct. */
export function ownersYear({ decimal }: Interest, checks: Checks) {
  const { oil, gas, liquids, deducts, countyTax } = checks;
  const cents = (amount: number) => roundToPlaces(amount, 2);
  const share = (sold?: Sold) =>
    sold ? cents(roundToPlaces(sold.volume * decimal, 2) * sold.price) : 0;
  const [oilValue, gasValue] = [share(oil), cents(sum(share(gas), share(liquids)))];
  const taken = share(deducts);
  const gross = cents(sum(oilValue, gasValue));
  return {
    gross,
    taxes: cents(sum(oilValue * OIL_TAX, (gasValue - taken) * GAS_TAX, countyTax)),
    taken,
    depletion: cents((gross - taken) * DEPLETION),
  };
}

/** The property as the filer tells it for 2025. */
export function royaltyProperty(interest: Interest): RentalFactValue {
  const { gross, taxes, taken, depletion } = ownersYear(interest, interest.thisYear);
  return {
    owner: "taxpayer",
    propertyType: "royalties",
    address: interest.address,
    royaltiesReceived: gross,
    expenses: {
      taxes,
      ...(taken > 0 && { other: taken, otherDescription: "Gathering and processing" }),
      depreciationOrDepletion: depletion,
    },
    royaltyActivity: "portfolio",
    qualifiedBusiness: false,
    allInvestmentAtRisk: true,
  };
}

/*
 * 13.3333 net acres in a 1,280-acre unit, leased at 1/4: 13.3333 / 1,280 x 1/4.
 * Two horizontal Spraberry wells, two miles long, on production since March 2022.
 * Together they made 430 barrels a day in the third year and 320 in the fourth, and
 * more gas with each barrel. Gas brings next to nothing in West Texas.
 */
export const MOCKERNUT: Interest = {
  address: {
    street: "Mockernut 17-20 Unit 1H and 2H",
    city: "Stanton",
    state: "TX",
    zip: "79782",
  },
  decimal: 0.00260417,
  lastYear: {
    oil: { volume: 157_380, price: 76.41 },
    gas: { volume: 283_600, price: 0.46 },
    liquids: { volume: 49_200, price: 22.9 },
    deducts: { volume: 417_100, price: 0.92 },
    countyTax: 1066.4,
  },
  thisYear: {
    oil: { volume: 116_940, price: 66.18 },
    gas: { volume: 250_500, price: 1.21 },
    liquids: { volume: 43_500, price: 21.35 },
    deducts: { volume: 368_400, price: 0.92 },
    countyTax: 811.27,
  },
};

/*
 * 40 net acres of a 160-acre lease of 2009 at 3/16: 40 / 160 x 3/16. Three
 * vertical wells on pump made 17 barrels a day between them in 2024, and make 7% less each year.
 * The gas of the wells is sold as it comes, with its liquids, and nothing is taken off.
 */
export const TULLIS: Interest = {
  address: {
    street: "Tullis Draw Lease",
    city: "Rankin",
    state: "TX",
    zip: "79778",
  },
  decimal: 0.046875,
  lastYear: {
    oil: { volume: 6370, price: 75.62 },
    gas: { volume: 17_900, price: 1.62 },
    countyTax: 884.12,
  },
  thisYear: {
    oil: { volume: 5924, price: 65.35 },
    gas: { volume: 16_840, price: 1.93 },
    countyTax: 742.55,
  },
};

/* 1/32 of the minerals under a lease of 1951 at 1/8. A waterflood of shallow sand: oil only, 5% less each year. */
export const HACKBERRY: Interest = {
  address: { street: "Hackberry Flat Cook Sand Unit", city: "Albany", state: "TX", zip: "76430" },
  decimal: 0.00390625,
  lastYear: { oil: { volume: 8912, price: 74.08 }, countyTax: 97.3 },
  thisYear: { oil: { volume: 8467, price: 63.92 }, countyTax: 88.64 },
};
