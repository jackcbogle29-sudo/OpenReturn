/*
 * The made-up employers, banks, brokers and agencies that send the families
 * their documents. A family names one by its id, so nobody invents a payer
 * twice, and one payer looks the same everywhere. A web search for each name
 * (December 2026) found no such business; the streets are invented.
 *
 * Tax IDs are 00-00900nn and phones 555-01nn, with nn the row's number: a new
 * row takes the next one, and no number changes.
 */

export interface Issuer {
  /** Names the source in a family, its file and the messages: "first-prairie". */
  id: string;
  name: string;
  /** Other ways its forms print the name. A family picks one with `printedAs`. */
  spellings: readonly string[];
  tin: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  /** Who signs for a trust or an estate, with the office: "Ada Moss, Trustee". */
  fiduciary?: string;
}

type Row = [
  number: number,
  name: string,
  street: string,
  place: string,
  areaCode: string,
  ...spellings: string[],
];

/*
 * The names are also a test of the payer matcher: endings and capitals, short
 * forms, and near misses that are other payers (the two Alderstone banks, Funds
 * I and II, the two Harrowick firms). Kestrel Row Bank took Marshgate Savings Bank
 * over in 2025: the same account, and no rule can know it.
 */
// prettier-ignore
const ROWS = {
  /* Employers. A firm that pays a contractor or grants stock is an employer too. */
  larkmoor: [1, "Larkmoor Instruments Inc.", "8800 Tinder Quarry Road", "Austin, TX 78744", "512", "LARKMOOR INSTRUMENTS"],
  "pecan-bend": [2, "Pecan Bend Clinic PLLC", "415 Mill Lantern Drive", "Round Rock, TX 78664", "512"],
  marrowfield: [3, "Marrowfield Supply Co.", "2700 Vinegate Avenue", "Fresno, CA 93725", "559", "MARROWFIELD SUPPLY COMPANY"],
  delverton: [4, "Delverton Foods Inc.", "1650 Orchard Signal Way", "Sacramento, CA 95826", "916"],
  quarrowby: [5, "Quarrowby Systems Inc.", "300 Copper Finch Parkway", "San Jose, CA 95134", "408", "QUARROWBY SYSTEMS"],
  tarnbrook: [6, "Tarnbrook Software Inc.", "77 Gannet Wharf Street", "Oakland, CA 94607", "510"],
  halvergate: [7, "Halvergate Logistics Corp.", "9120 Palm Ledger Boulevard", "Tampa, FL 33619", "813", "HALVERGATE LOGISTICS"],
  cinderbrook: [8, "Cinderbrook Dental Group Inc.", "540 Slate Heron Street", "San Diego, CA 92108", "619"],
  norringham: [9, "Norringham Aerospace Inc.", "6100 Plover Field Road", "Seattle, WA 98108", "206", "NORRINGHAM AEROSPACE"],
  thornwick: [10, "Thornwick Medical Center", "2200 Bayou Sexton Drive", "Houston, TX 77054", "713"],
  ellerbeck: [11, "Ellerbeck Machine Works LLC", "1408 Tanner Ridge Pike", "Knoxville, TN 37914", "865"],
  "salt-hollow": [12, "Salt Hollow Supper House LLC", "212 Fiddler Lamp Alley", "Nashville, TN 37206", "615"],
  wexcombe: [13, "Wexcombe College", "1 Founders Elm Circle", "Gainesville, FL 32601", "352", "WEXCOMBE COLLEGE BURSAR"],
  brackenhall: [14, "Brackenhall Energy LLC", "5050 Mesa Drover Highway", "Midland, TX 79706", "432", "BRACKENHALL ENERGY"],
  "sorrel-fork": [15, "Sorrel Fork Operating LLC", "318 Pumpjack Hollow Road", "Odessa, TX 79763", "432"],
  dunmere: [16, "Dunmere Petroleum LP", "900 Caliche Fern Street", "Abilene, TX 79601", "325", "DUNMERE PETROLEUM, L.P."],
  /* Banks and credit unions. */
  "first-prairie": [17, "First Prairie Bank", "100 Granger Bell Avenue", "Lubbock, TX 79401", "806", "FIRST PRAIRIE BANK, N.A."],
  tallowfield: [18, "Tallowfield Federal Credit Union", "4200 Canal Lark Road", "Fresno, CA 93710", "559", "Tallowfield Fed Credit Union", "TALLOWFIELD FCU"],
  alderstone: [19, "Alderstone National Bank", "25 Quarrymen Row", "Omaha, NE 68102", "402", "ALDERSTONE NATIONAL BANK, N.A."],
  "alderstone-prairie-city": [20, "Alderstone National Bank of Prairie City", "8 Depot Clover Street", "Prairie City, IA 50228", "515"],
  marshgate: [21, "Marshgate Savings Bank", "640 Wicker Tide Street", "Galveston, TX 77550", "409", "MARSHGATE SAVINGS BANK, FSB"],
  "kestrel-row": [22, "Kestrel Row Bank", "640 Wicker Tide Street", "Galveston, TX 77550", "409", "KESTREL ROW BANK, N.A."],
  copperline: [23, "Copperline Savings Bank", "71 Assay Bell Street", "Sacramento, CA 95814", "916"],
  mossgate: [24, "Mossgate Credit Union", "3300 Fir Bramble Way", "Tacoma, WA 98409", "253", "MOSSGATE CU"],
  "juniper-flat": [25, "Juniper Flat Bank", "19 Sagebell Plaza", "Reno, NV 89501", "775"],
  fjellvik: [26, "Fjellvik Sparebank ASA", "Storkgata 118", "Bergen, NO 5015", "713"],
  /* Brokers, exchanges and funds. */
  harrowick: [27, "Harrowick Brokerage Services LLC", "1200 Spindle Court Tower", "St. Louis, MO 63101", "314", "Harrowick Brokerage LLC", "Harrowick", "HARROWICK"],
  stonequay: [28, "Stonequay Securities LLC", "45 Chandlers Reach", "Boston, MA 02210", "617", "STONEQUAY SECURITIES"],
  vellacott: [29, "Vellacott Brokerage Inc.", "860 Gable Finch Road", "Omaha, NE 68124", "402", "VELLACOTT"],
  coinhollow: [30, "Coinhollow Exchange Inc.", "510 Ferry Lantern Street", "San Francisco, CA 94105", "415"],
  "thornlake-i": [31, "Thornlake Partners Fund I LP", "33 Heronsgate Lane", "Greenwich, CT 06830", "203", "THORNLAKE PARTNERS FUND I, L.P."],
  "thornlake-ii": [32, "Thornlake Partners Fund II LP", "33 Heronsgate Lane", "Greenwich, CT 06830", "203", "THORNLAKE PARTNERS FUND II, L.P."],
  "harrowick-equity": [33, "Harrowick Private Equity Partners LP", "1200 Spindle Court Tower", "St. Louis, MO 63101", "314"],
  /* Lenders, plans and insurers. */
  "cedar-gate": [34, "Cedar Gate Mortgage Co.", "7000 Rafter Loop", "Dallas, TX 75247", "214", "CEDAR GATE MORTGAGE"],
  winterbourne: [35, "Winterbourne Loan Servicing LLC", "2424 Ledgerstone Drive", "Phoenix, AZ 85034", "602"],
  penwick: [36, "Penwick Student Loan Servicing LLC", "615 Inkwell Terrace", "Madison, WI 53703", "608", "PENWICK LOAN SERVICING"],
  ashlarton: [37, "Ashlarton Retirement Trust Company", "1900 Keystone Wren Street", "Des Moines, IA 50309", "515", "ASHLARTON TRUST CO"],
  "caprock-educators": [38, "Caprock Educators Retirement Plan", "350 Chalkline Avenue", "Amarillo, TX 79101", "806", "CAPROCK EDUCATORS RET PLAN"],
  clearfern: [39, "Clearfern Health Savings Bank", "88 Poultice Hill Road", "Fargo, ND 58102", "701"],
  "beacon-acre": [40, "Beacon Acre College Savings Plan", "1010 Mortarboard Lane", "Tallahassee, FL 32301", "850"],
  meadowfern: [41, "Meadowfern Health Plan", "4545 Splint Garden Way", "Oakland, CA 94612", "510"],
  /* Agencies and others. */
  /* The one real name: Form SSA-1099 prints it, and no address or number of the office. */
  ssa: [47, "Social Security Administration", "1 Benefit Lantern Plaza", "Fresno, CA 93721", "559"],
  "state-benefits": [42, "Statewide Unemployment Benefits Office", "12 Civic Thrush Plaza", "Sacramento, CA 95814", "916"],
  swiftlark: [43, "Swiftlark Payments Inc.", "2020 Tollbell Street", "Las Vegas, NV 89101", "702"],
  keystile: [44, "Keystile Title & Escrow Co.", "470 Deed Harbor Road", "Houston, TX 77002", "713"],
  "silver-juniper": [45, "Silver Juniper Casino LLC", "5 Lucky Quail Drive", "Reno, NV 89502", "775", "SILVER JUNIPER CASINO"],
  pebblewick: [46, "Pebblewick Preschool Inc.", "234 Thimble Oak Court", "Fresno, CA 93711", "559", "PEBBLEWICK PRESCHOOL"],
} satisfies Record<string, Row>;

export type IssuerId = keyof typeof ROWS;

const twoDigits = (number: number): string => String(number).padStart(2, "0");

function issuerOf(id: string, [number, name, street, place, areaCode, ...spellings]: Row): Issuer {
  const [, city = "", state = "", zip = ""] = /^(.*), (\w\w) (\w+)$/.exec(place) ?? [];
  const nn = twoDigits(number);
  const [tin, phone] = [`00-00900${nn}`, `${areaCode}-555-01${nn}`];
  return { id, name, spellings, tin, street, city, state, zip, phone };
}

export const ISSUERS = Object.fromEntries(
  Object.entries<Row>(ROWS).map(([id, row]) => [id, issuerOf(id, row)]),
) as Record<IssuerId, Issuer>;

/** One of a family's twenty SSNs. Its people have the first ones, and an issuer who is a person the last. */
export const ssnAt = (familyNumber: number, place: number): string =>
  `400-00-${9100 + 20 * (familyNumber - 1) + place}`;

type OwnIssuer = Omit<Issuer, "tin" | "spellings"> & {
  spellings?: readonly string[];
  /** A nanny or a sitter: a person has an SSN, not an EIN. */
  isPerson?: true;
};

/** An issuer of one family only (its own corporation or trust), with an ID from the family's block. */
export const ownIssuer = (
  familyNumber: number,
  number: number,
  { isPerson, ...own }: OwnIssuer,
): Issuer => ({
  spellings: [],
  ...own,
  tin: isPerson
    ? ssnAt(familyNumber, 20 - number)
    : `00-009${twoDigits(familyNumber)}${twoDigits(number)}`,
});
