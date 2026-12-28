import { limits } from "../../giftTax/input.js";
import { formatDollars, roundDollars, roundToPlaces } from "../../money.js";
import type { DonorDetails } from "./details.js";
import type { Form709 } from "./types.js";

/*
 * IRC 2001(c), 2502(a). 2026 instructions, Table for Computing Gift Tax.
 * Lower bound, tax at that bound and percent of excess.
 */
const rates: readonly [number, number, number][] = [
  [1000000, 345800, 40],
  [750000, 248300, 39],
  [500000, 155800, 37],
  [250000, 70800, 34],
  [150000, 38800, 32],
  [100000, 23800, 30],
  [80000, 18200, 28],
  [60000, 13000, 26],
  [40000, 8200, 24],
  [20000, 3800, 22],
  [10000, 1800, 20],
  [0, 0, 18],
];

export function giftTax(base: number) {
  const [start, tax, rate] = rates.find(([threshold]) => base >= threshold)!;
  return roundToPlaces(tax + ((base - start) * rate) / 100, 2);
}

// Table of Basic Exclusion and Credit Amounts. No DSUE or restored exclusion.
const earlier: readonly [number, number][] = [
  [1982, 225000],
  [1983, 275000],
  [1984, 325000],
  [1985, 400000],
  [1986, 500000],
  [1987, 600000],
  [1998, 625000],
  [1999, 650000],
  [2000, 675000],
  [2002, 1000000],
  [2011, 5000000],
  [2012, 5120000],
  [2013, 5250000],
  [2014, 5340000],
  [2015, 5430000],
  [2016, 5450000],
  [2017, 5490000],
  [2018, 11180000],
  [2019, 11400000],
  [2020, 11580000],
  [2021, 11700000],
  [2022, 12060000],
  [2023, 12920000],
  [2024, 13610000],
  [2025, limits[2025].lifetime],
];

export function amount(value: number) {
  const cents = roundDollars(value * 100);
  const fraction = cents % 100;
  const dollars = formatDollars((cents - fraction) / 100);
  return fraction ? dollars + "." + String(fraction).padStart(2, "0") : dollars;
}

/*
 * Instructions, Schedule B, column (c). Up to $500,000 the credit actually
 * applied equals the incremental tax here (1982 onward, no prior tax due).
 * Above it the worksheet recomputes the same difference at current rates.
 * If the year's credit could not cover it, this history is out of scope.
 */
export function priorGifts(paper: Partial<Form709>, donor: DonorDetails, stops: string[]) {
  let prior = 0;
  const periods = donor.previous.slice().sort((left, right) => left.year - right.year);
  if (!periods.length) return;
  const lines = [
    "2026 Form 709 | Schedule B, column (c) | " + donor.first + " " + donor.last,
    "Year: tax through this year minus tax through the previous period = credit used",
  ];
  for (const [index, { year, office, taxable }] of periods.entries()) {
    const before = giftTax(prior);
    prior = roundToPlaces(prior + taxable, 2);
    const after = giftTax(prior);
    const cap = earlier
      .slice()
      .reverse()
      .find(([since]) => year >= since)![1];
    if (prior > cap)
      stops.push("Prior gifts exceed the " + year + " exclusion. Reconcile prior gift tax.");
    const credit = roundToPlaces(after - before, 2);
    lines.push(year + ": $" + amount(after) + " - $" + amount(before) + " = $" + amount(credit));
    const row = priorRows[index]!;
    paper[`6.b.${row}.year`] = String(year);
    paper[`6.b.${row}.office`] = office;
    paper[`6.b.${row}.credit`] = credit;
    paper[`6.b.${row}.specific`] = 0;
    paper[`6.b.${row}.taxable`] = taxable;
  }
  paper["6.b.credit"] = giftTax(prior);
  paper["6.b.specific"] = 0;
  paper["6.b.taxable"] = prior;
  paper["6.b.excess"] = 0;
  paper["6.b.total"] = prior;
  return lines.join("\n");
}
const priorRows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19] as const;

/*
 * DECISION (2026-12-28, by the author, 709-2): Part II lines 19 and 20a
 * describe only positive differences. How To Complete Form 709 asks for
 * entries in each field. Print both zero amounts, not bank information.
 * IRC 2505(a). No prepayment, foreign tax, specific exemption or GST.
 */
export function taxComputation(paper: Partial<Form709>, stops: string[]) {
  const gifts = paper["5.a4.11"]!;
  const prior = paper["6.b.total"] ?? 0;
  const lifetime = roundToPlaces(gifts + prior, 4);
  const tax = giftTax(lifetime);
  const before = giftTax(prior);
  const increase = roundToPlaces(tax - before, 2);
  const credit = limits[2026].credit;
  const used = paper["6.b.credit"] ?? 0;
  const available = Math.max(0, roundToPlaces(credit - used, 2));
  const applied = Math.min(increase, available);
  const due = roundToPlaces(increase - applied, 2);
  if (due > 0)
    stops.push("Gift tax due on Part II line 15: $" + amount(due) + ". A preparer must finish.");
  return {
    "0.tax.1": gifts,
    "0.tax.2": prior,
    "0.tax.3": lifetime,
    "0.tax.4": tax,
    "0.tax.5": before,
    "0.tax.6": increase,
    "0.tax.7": credit,
    "0.tax.8": used,
    "0.tax.9": available,
    "0.tax.10": 0,
    "0.tax.11": available,
    "0.tax.12": applied,
    "0.tax.13": 0,
    "0.tax.14": applied,
    "0.tax.15": due,
    "0.tax.16": 0,
    "0.tax.17": due,
    "0.tax.18": 0,
    "0.tax.19": due,
    "0.tax.20a": 0,
  } satisfies Partial<Form709>;
}
