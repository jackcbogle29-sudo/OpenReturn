/* The states of an address: the first three digits of their ZIP codes, and which tax no wages. */

type Range = [first: number, last: number];

/* USPS Publication 65: three-digit ZIP prefixes by state. */
const ZIP_PREFIXES: Record<string, Range[]> = {
  ...{ AL: [[350, 369]], AK: [[995, 999]], AZ: [[850, 865]], AR: [[716, 729]] },
  ...{ CA: [[900, 961]], CO: [[800, 816]], CT: [[60, 69]], DE: [[197, 199]] },
  ...{ DC: [[200, 205]], FL: [[320, 349]], HI: [[967, 968]], ID: [[832, 838]] },
  GA: [
    [300, 319],
    [398, 399],
  ],
  ...{ IL: [[600, 629]], IN: [[460, 479]], IA: [[500, 528]], KS: [[660, 679]] },
  ...{ KY: [[400, 427]], LA: [[700, 714]], ME: [[39, 49]], MD: [[206, 219]] },
  MA: [
    [10, 27],
    [55, 55],
  ],
  ...{ MI: [[480, 499]], MN: [[550, 567]], MS: [[386, 397]], MO: [[630, 658]] },
  ...{ MT: [[590, 599]], NE: [[680, 693]], NV: [[889, 898]], NH: [[30, 38]] },
  ...{ NJ: [[70, 89]], NM: [[870, 884]], NC: [[270, 289]], ND: [[580, 588]] },
  NY: [
    [5, 5],
    [63, 63],
    [100, 149],
  ],
  ...{ OH: [[430, 459]], OK: [[730, 749]], OR: [[970, 979]], PA: [[150, 196]] },
  ...{ RI: [[28, 29]], SC: [[290, 299]], SD: [[570, 577]], TN: [[370, 385]] },
  TX: [
    [733, 733],
    [750, 799],
    [885, 885],
  ],
  UT: [[840, 847]],
  VA: [
    [201, 201],
    [220, 246],
  ],
  ...{ VT: [[50, 59]], WA: [[980, 994]], WV: [[247, 268]], WI: [[530, 549]] },
  WY: [[820, 831]],
};

/** The states with no income tax on wages: a W-2 leaves boxes 15 to 17 blank there. */
export const NO_WAGE_TAX = ["AK", "FL", "NV", "NH", "SD", "TN", "TX", "WA", "WY"];

export const isState = (state: string): boolean => state in ZIP_PREFIXES;

/** What is wrong with a state and its ZIP code, or nothing. A foreign address has another country's code. */
export function placeProblem({ state, zip }: { state: string; zip: string }): string | undefined {
  const ranges = ZIP_PREFIXES[state];
  if (!ranges) return `${state} is not the two letters of a state`;
  const prefix = /^\d{5}(-\d{4})?$/.test(zip) ? Number(zip.slice(0, 3)) : -1;
  if (ranges.some(([first, last]) => prefix >= first && prefix <= last)) return undefined;
  return `the ZIP code ${zip} is not in ${state}`;
}
