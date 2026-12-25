/*
 * One lot of employee stock purchase plan shares: the examples of the
 * regulation (26 CFR 1.423-2(k)(3), 1.421-2(b)(1)(ii)) and of Pub. 525, and the
 * made-up lots of `leilwin` at other sale prices.
 */

import { describe, expect, it } from "vitest";
import { heldLongEnough, ordinaryIncome, type EsppLot } from "../../../src/espp/lot.js";

const LATER = "2026-01-01";

/* Income, correct basis and capital gain of a lot. */
function figures(lot: EsppLot) {
  const income = ordinaryIncome(lot);
  const basis = lot.shares * lot.form.box5 + income;
  return [income, basis, lot.proceeds - basis].map((amount) => Math.round(amount * 100) / 100);
}

/* One share of the regulation's examples: granted June 1, 2010, bought June 1, 2011. */
const share = (form: EsppLot["form"], sold: string, proceeds: number): EsppLot => ({
  form,
  granted: "2010-06-01",
  exercised: "2011-06-01",
  sold,
  shares: 1,
  proceeds,
});

describe("held long enough (cfr-26-2025::sec::s1.423-2::k-3)", () => {
  it("Example 1: $15 of income, basis $100, gain $50", () => {
    const lot = share({ box3: 100, box4: 100, box5: 85 }, "2013-01-01", 150);
    expect(figures(lot)).toEqual([15, 100, 50]);
  });

  it("Example 2: sold for $75, below the $85 paid: no income, a loss of $10", () => {
    const lot = share({ box3: 100, box4: 100, box5: 85 }, "2014-01-01", 75);
    expect(figures(lot)).toEqual([0, 85, -10]);
  });

  it("Example 3: 90% of the value at exercise: box 8 of $90, not the $108 paid, gives $10", () => {
    const lot = share({ box3: 100, box4: 120, box5: 108, box8: 90 }, "2013-01-01", 150);
    expect(figures(lot)).toEqual([10, 118, 32]);
  });

  it("Example 4: 95% of the lower value: $5, $100, $50", () => {
    const lot = share({ box3: 100, box4: 120, box5: 95, box8: 95 }, "2013-01-01", 150);
    expect(figures(lot)).toEqual([5, 100, 50]);
  });
});

describe("Pub. 525, employee stock purchase plan (statutory-stock-options::b10 to b12)", () => {
  const willow = {
    form: { box3: 22, box4: 23, box5: 20 },
    granted: "2022-01-03",
    exercised: "2023-07-03",
    shares: 100,
    proceeds: 3000,
  };

  it("Example 10: held 14 months after the exercise: $200 as wages, $800 gain", () => {
    expect(figures({ ...willow, sold: "2024-09-03" })).toEqual([200, 2200, 800]);
  });

  it("Example 11: held 6 months: $300 as wages, $700 gain", () => {
    expect(figures({ ...willow, sold: "2024-01-03" })).toEqual([300, 2300, 700]);
  });
});

describe("the leilwin lots at other prices", () => {
  const june2023 = (proceeds: number): EsppLot => ({
    form: { box3: 50, box4: 44, box5: 37.4, box8: 42.5 },
    granted: "2023-01-03",
    exercised: "2023-06-30",
    sold: "2025-09-15",
    shares: 300,
    proceeds,
  });
  const december2024 = (proceeds: number): EsppLot => ({
    form: { box3: 60, box4: 80, box5: 51, box8: 51 },
    granted: "2024-07-01",
    exercised: "2024-12-31",
    sold: "2025-03-14",
    shares: 200,
    proceeds,
  });

  it("held long enough: a gain, a gain smaller than the discount, a loss", () => {
    expect(figures(june2023(21300))).toEqual([2250, 13470, 7830]);
    expect(figures(june2023(12000))).toEqual([780, 12000, 0]);
    expect(figures(june2023(10500))).toEqual([0, 11220, -720]);
  });

  it("not held long enough: the income does not depend on the price, even below cost", () => {
    expect(figures(december2024(18000))).toEqual([5800, 16000, 2000]);
    expect(figures(december2024(14800))).toEqual([5800, 16000, -1200]);
    expect(figures(december2024(9000))).toEqual([5800, 16000, -7000]);
  });
});

describe("heldLongEnough", () => {
  const dates = (granted: string, exercised: string, sold: string) =>
    heldLongEnough({ ...share({ box3: 1, box4: 1, box5: 1 }, sold, 1), granted, exercised });

  it("2 years from the grant: June 1, 2006 needs June 2, 2008 (s1.421-2::b-1-ii-ex1)", () => {
    expect(dates("2006-06-01", "2006-08-01", "2008-06-01")).toBe(false);
    expect(dates("2006-06-01", "2006-08-01", "2008-06-02")).toBe(true);
  });

  it("and 1 year from the exercise, whichever is later", () => {
    expect(dates("2022-01-03", "2024-06-28", "2025-06-28")).toBe(false);
    expect(dates("2022-01-03", "2024-06-28", "2025-06-29")).toBe(true);
  });

  it("a grant on February 29", () => {
    expect(dates("2024-02-29", "2024-08-30", "2026-02-28")).toBe(false);
    expect(dates("2024-02-29", "2024-08-30", "2026-03-01")).toBe(true);
  });

  it("a sale years later", () => {
    expect(dates("2010-06-01", "2011-06-01", LATER)).toBe(true);
  });
});
