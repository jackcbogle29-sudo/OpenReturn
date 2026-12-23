/*
 * Last year's return as the facts the app records from its PDF
 * (cade/src/mastra/workflows/ingestPriorReturn/toFacts.ts). The payers it lists
 * are those of the 2024 documents: no recipe names one twice.
 */

import { bornBeforeJan2Of } from "../../../src/birthDate.js";
import {
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  type PartnershipK1FactValue,
  type PriorYearEntityCarryoversFactValue,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
  type SCorporationK1FactValue,
  type TrustK1FactValue,
} from "../../../src/facts/index.js";
import { roundDollars } from "../../../src/money.js";
import type { ConsolidatedValue } from "../documents/consolidated1099.js";
import { maskTin } from "../documents/printing.js";
import type { Dependent, Family, OtherLines540, Person } from "./family.js";
import {
  familyDocuments,
  inYear,
  ssnOf,
  TAX_YEARS,
  type FamilyDocument,
  type Year,
} from "./familyDocuments.js";
import type { FactDraft } from "./formTypeSpec.js";
import type { Return2024 } from "./return2024.js";
import { filesScheduleB, payers2024, readDocuments, type SaleBox } from "./return2024Documents.js";

const RETURN_YEAR = TAX_YEARS.lastYear;
const OTHER_LINES_540: Array<keyof OtherLines540> = [
  ...(["line72", "line75", "line76", "line77", "line91", "line92"] as const),
];

/** What the return takes from the 2024 documents. */
export const documents2024 = (family: Family) =>
  readDocuments(familyDocuments(family, "lastYear").flatMap(({ facts }) => facts));

/* The payers of Schedule B: those of the documents, and the ones that sent none. */
function listed2024(family: Family) {
  const read = documents2024(family);
  const { line2b, line3b } = family.lastYear.noDocument ?? {};
  const row = (item: typeof line2b) =>
    item?.payer ? [{ name: item.payer, amount: roundDollars(item.amount) }] : [];
  return {
    ...read,
    interest: [...read.interest, ...row(line2b)],
    dividends: [...read.dividends, ...row(line3b)],
  };
}

/* The copies of W-2s and 1099-Rs in the packet. A preparer's summary masks their numbers. */
function copiesIn({ packet, copiesInPacket }: Family["lastYear"]): "plain" | "masked" | undefined {
  if (packet) return packet.preparer && "masked";
  return copiesInPacket ? "plain" : undefined;
}

/* "prior_year_return.form_8606.taxpayer" is on Form 8606. The other names are not of forms. */
const formCodeOf = ([, key]: FactDraft): string[] =>
  /^prior_year_return\.((?:form|schedule|ftb)_[^.]+)/.exec(key)?.slice(1) ?? [];

function recurringSources(family: Family, documents: FamilyDocument[]) {
  const { lastYear } = family;
  const { hasHouseholdEmployee, foreignAccount } = lastYear;
  const read = listed2024(family);
  const lists = payers2024(read, { foreignAccount, copies: copiesIn(lastYear) });
  const hasK1 = documents.some(({ form }) => form.startsWith("k-1"));
  const forms: Record<string, unknown> = {
    form_1040: true,
    schedule_1: lastYear.schedule1,
    schedule_2: lastYear.schedule2,
    schedule_3: lastYear.schedule3,
    schedule_a: lastYear.scheduleA,
    schedule_b: filesScheduleB(read, foreignAccount),
    schedule_c: lastYear.businesses,
    schedule_d: lastYear.scheduleD,
    schedule_e: hasK1 || lastYear.rentals,
    schedule_h: hasHouseholdEmployee,
    form_2441: lists.childcareProviders.length,
    form_w2: lists.w2Employers.length,
    form_1099r: lists.retirementPayers.length,
    form_540: lastYear.form540,
  };
  const filed = Object.keys(forms).filter((code) => forms[code]);
  return {
    returnYear: RETURN_YEAR,
    ...Object.fromEntries(Object.entries(lists).filter(([, rows]) => rows.length > 0)),
    ...(hasHouseholdEmployee && { hasHouseholdEmployee }),
    ...(foreignAccount && { hasForeignAccounts: true }),
    formsPresent: [...new Set([...filed, ...(lastYear.other ?? []).flatMap(formCodeOf)])],
  };
}

function entityCarryovers(
  { lastYear }: Family,
  documents: FamilyDocument[],
): PriorYearEntityCarryoversFactValue | undefined {
  const { k1s: carried = {}, rentals, businesses } = lastYear;
  const k1s = documents
    .filter(({ form }) => form.startsWith("k-1"))
    .map(({ printedName, source, value }) => ({
      entityName: printedName,
      ein: source.issuer.tin,
      entityType: (value as SCorporationK1FactValue | PartnershipK1FactValue | TrustK1FactValue)
        .form,
      ...carried[source.id],
    }));
  if (k1s.length === 0 && !rentals && !businesses) return undefined;
  return {
    returnYear: RETURN_YEAR,
    ...(k1s.length > 0 && { k1s }),
    ...(rentals && { rentals }),
    ...(businesses && { businesses }),
  };
}

const birthYear = (dob: string): number => Number(dob.slice(-4));

/** The dependents whom the year's return claims: born by its end, and not left out by the recipe. */
export const claimedIn = (year: Year, { dependents = [] }: Family): Dependent[] =>
  dependents.filter(
    ({ dob, onReturn }) => onReturn?.[year] !== false && birthYear(dob) <= TAX_YEARS[year],
  );

function form1040(family: Family): PriorYearForm1040FactValue {
  const { taxpayer, spouse, lastYear } = family;
  const { street, apt, city, state, zip } = inYear(family.address, "lastYear");
  const filingStatus = inYear(family.filingStatus, "lastYear");
  const printed = (ssn: string) => (lastYear.packet?.preparer ? maskTin(ssn) : ssn);
  const person = (who: "taxpayer" | "spouse", { first, last, occupation, dob }: Person) => ({
    firstName: first,
    lastName: last,
    ssn: printed(ssnOf(family, who)),
    occupation,
    ...(bornBeforeJan2Of(dob, RETURN_YEAR - 64) && { bornBeforeThreshold: true }),
  });
  const claimed = claimedIn("lastYear", family);
  return {
    returnYear: RETURN_YEAR,
    filingStatus,
    taxpayer: person("taxpayer", taxpayer),
    ...(spouse && filingStatus.startsWith("married") && { spouse: person("spouse", spouse) }),
    address: { street, ...(apt && { apt }), city, state, zip },
    ...(claimed.length > 0 && {
      dependents: claimed.map(({ first, last, relationship, dob }) => ({
        firstName: first,
        lastName: last,
        ssn: printed(ssnOf(family, first)),
        relationship,
        /* Under 17 at the end of the year. */
        [birthYear(dob) >= RETURN_YEAR - 16 ? "childTaxCredit" : "creditForOtherDependents"]: true,
      })),
    }),
    digitalAssets: lastYear.hasDigitalAssets ?? false,
    itemized: lastYear.scheduleA !== undefined,
    lines: lastYear.form1040,
  };
}

/** The `prior_year_return.*` facts. */
export function lastYearFacts(family: Family): FactDraft[] {
  const { lastYear } = family;
  const documents = familyDocuments(family, "lastYear");
  /* The app's facts have no place for these lines. */
  const without = (lines: object = {}, ...names: string[]) =>
    Object.fromEntries(Object.entries(lines).filter(([line]) => !names.includes(line)));
  const schedule1 = without(lastYear.schedule1, "line8a");
  const lines540 = without(lastYear.form540, ...OTHER_LINES_540);
  const form540: PriorYearForm540FactValue | undefined = lastYear.form540 && {
    returnYear: RETURN_YEAR,
    returnForm: "540",
    filingStatus: inYear(family.filingStatus, "lastYear"),
    lines: lines540,
  };
  const schedule = (lines: object | undefined) => lines && { returnYear: RETURN_YEAR, ...lines };
  const facts: Array<[key: string, value: unknown]> = [
    [PRIOR_YEAR_RETURN_KEYS.form1040, form1040(family)],
    [PRIOR_YEAR_RETURN_KEYS.schedule1, schedule(lastYear.schedule1 && schedule1)],
    [PRIOR_YEAR_RETURN_KEYS.schedule2, schedule(lastYear.schedule2)],
    [PRIOR_YEAR_RETURN_KEYS.schedule3, schedule(lastYear.schedule3)],
    [PRIOR_YEAR_RETURN_KEYS.scheduleA, schedule(lastYear.scheduleA)],
    [PRIOR_YEAR_RETURN_KEYS.scheduleD, schedule(lastYear.scheduleD)],
    [PRIOR_YEAR_RETURN_KEYS.form540, form540],
    [PRIOR_YEAR_RETURN_KEYS.entityCarryovers, entityCarryovers(family, documents)],
    [PRIOR_YEAR_RETURN_KEYS.recurringSources, recurringSources(family, documents)],
  ];
  return [
    ...facts
      .filter(([, value]) => value !== undefined)
      .map(([key, value]): FactDraft => [PRIOR_YEAR_RETURN_CATEGORY, key, value]),
    ...(lastYear.other ?? []),
  ];
}

/* A sale's box on Form 8949 for 2024, by trade id: "partII.boxD" → "D". */
const saleBoxesOf = (documents: FamilyDocument[]): Record<string, SaleBox> =>
  Object.fromEntries(
    documents
      .flatMap(({ value }) => (value as Partial<ConsolidatedValue>).sales ?? [])
      .map(({ trade, box }) => [trade.tradeId, box.slice(-1) as SaleBox]),
  );

/** What return2024Pdf() takes to draw the 2024 return, or nothing for a family with no packet. */
export function return2024Input(family: Family): Return2024 | undefined {
  const { taxpayer, spouse, lastYear } = family;
  const { packet, hasDigitalAssets, foreignAccount } = lastYear;
  if (!packet) return undefined;
  const { form1040, schedule1, schedule2, schedule3, scheduleA, scheduleD, form540, other } =
    lastYear;
  const documents = familyDocuments(family, "lastYear");
  const withSsn = <Item extends object>(person: Item, who: string) => ({
    ...person,
    ssn: ssnOf(family, who),
  });
  return {
    filingStatus: inYear(family.filingStatus, "lastYear"),
    taxpayer: withSsn(taxpayer, "taxpayer"),
    ...(spouse && { spouse: withSsn(spouse, "spouse") }),
    dependents: claimedIn("lastYear", family).map((person) => withSsn(person, person.first)),
    address: inYear(family.address, "lastYear"),
    lastYear: { form1040, schedule1, schedule2, schedule3, scheduleA, scheduleD, form540, other },
    documents: documents.flatMap(({ facts }) => facts),
    print: {
      ...packet,
      saleBoxes: { ...saleBoxesOf(documents), ...packet.saleBoxes },
      digitalAssets: hasDigitalAssets,
      foreignAccount,
    },
  };
}
