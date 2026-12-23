/*
 * Last year's return as the facts the app records from its PDF
 * (cade/src/mastra/workflows/ingestPriorReturn/toFacts.ts). The payers it lists
 * are those of the 2024 documents: no recipe names one twice.
 */

import { bornBeforeJan2Of } from "../../../src/birthDate.js";
import {
  makeDividendFactKey,
  makeInterestFactKey,
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  type PriorYearEntityCarryoversFactValue,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
} from "../../../src/facts/index.js";
import { roundDollars, sum } from "../../../src/money.js";
import type { Dependent, Family, Person } from "./family.js";
import {
  familyDocuments,
  inYear,
  ssnOf,
  TAX_YEARS,
  type FamilyDocument,
  type Year,
} from "./familyDocuments.js";
import { one, type FactDraft, type PayerList } from "./formTypeSpec.js";

/** A payer as last year's return prints it, one for each printed row. */
export interface PriorYearPayer {
  name: string;
  amount?: number;
  ein?: string;
}

const RETURN_YEAR = TAX_YEARS.lastYear;
/* Schedule B is filed for more than this of taxable interest or of ordinary dividends. */
const SCHEDULE_B_OVER = 1500;

function payerRows(documents: FamilyDocument[], list: PayerList, copies = false): PriorYearPayer[] {
  return documents.flatMap(({ form, printedName, onReturn, source }) => {
    const amount = onReturn[list];
    if (!amount) return [];
    const name = form.startsWith("k-1") ? `From K-1: ${printedName}` : printedName;
    return [{ name, amount: roundDollars(amount), ...(copies && { ein: source.issuer.tin }) }];
  });
}

/** Whether the 2024 return has a Schedule B, which names each payer of interest and dividends. */
export function filesScheduleB(family: Family, documents: FamilyDocument[]): boolean {
  const total = (list: PayerList) => sum(...documents.map(({ onReturn }) => onReturn[list]));
  return (
    total("interestPayers") > SCHEDULE_B_OVER ||
    total("dividendPayers") > SCHEDULE_B_OVER ||
    family.lastYear.hasForeignAccounts === true
  );
}

/* "prior_year_return.form_8606.taxpayer" is on Form 8606. The other names are not of forms. */
const formCodeOf = ([, key]: FactDraft): string[] =>
  /^prior_year_return\.((?:form|schedule|ftb)_[^.]+)/.exec(key)?.slice(1) ?? [];

function recurringSources(family: Family, documents: FamilyDocument[]) {
  const { lastYear } = family;
  const { copiesInPacket, hasHouseholdEmployee, hasForeignAccounts } = lastYear;
  const scheduleB = filesScheduleB(family, documents);
  const lists: Partial<Record<PayerList, PriorYearPayer[]>> = {
    ...(copiesInPacket && {
      w2Employers: payerRows(documents, "w2Employers", true),
      retirementPayers: payerRows(documents, "retirementPayers", true),
    }),
    ...(scheduleB && {
      interestPayers: payerRows(documents, "interestPayers"),
      dividendPayers: payerRows(documents, "dividendPayers"),
    }),
    childcareProviders: payerRows(documents, "childcareProviders"),
  };
  const printed = Object.entries(lists).filter(([, rows]) => rows.length > 0);
  const hasK1 = documents.some(({ form }) => form.startsWith("k-1"));
  const forms: Record<string, unknown> = {
    form_1040: true,
    schedule_1: lastYear.schedule1,
    schedule_2: lastYear.schedule2,
    schedule_3: lastYear.schedule3,
    schedule_a: lastYear.scheduleA,
    schedule_b: scheduleB,
    schedule_c: lastYear.businesses,
    schedule_d: lastYear.scheduleD,
    schedule_e: hasK1 || lastYear.rentals,
    schedule_h: hasHouseholdEmployee,
    form_2441: lists.childcareProviders?.length,
    form_w2: lists.w2Employers?.length,
    form_1099r: lists.retirementPayers?.length,
    form_540: lastYear.form540,
  };
  const filed = Object.keys(forms).filter((code) => forms[code]);
  return {
    returnYear: RETURN_YEAR,
    ...Object.fromEntries(printed),
    ...(hasHouseholdEmployee && { hasHouseholdEmployee }),
    ...(hasForeignAccounts && { hasForeignAccounts }),
    formsPresent: [...new Set([...filed, ...(lastYear.other ?? []).flatMap(formCodeOf)])],
  };
}

function entityCarryovers(
  { lastYear }: Family,
  documents: FamilyDocument[],
): PriorYearEntityCarryoversFactValue | undefined {
  const { k1s: carried = {}, rentals, businesses } = lastYear;
  const types = { "k-1-1065": "1065", "k-1-1120-s": "1120-S", "k-1-1041": "1041" } as const;
  const k1s = documents.flatMap(({ form, printedName, source }) =>
    form in types
      ? [
          {
            entityName: printedName,
            ein: source.issuer.tin,
            entityType: types[form as keyof typeof types],
            ...carried[source.id],
          },
        ]
      : [],
  );
  if (k1s.length === 0 && !rentals && !businesses) return undefined;
  return {
    returnYear: RETURN_YEAR,
    ...(k1s.length > 0 && { k1s }),
    ...(rentals && { rentals }),
    ...(businesses && { businesses }),
  };
}

const birthYear = (dob: string): number => Number(dob.slice(-4));

/** Whether the year's return claims a dependent: born by its end, and not left out by the recipe. */
export const claimedIn = (year: Year, { dob, onReturn }: Dependent): boolean =>
  onReturn?.[year] !== false && birthYear(dob) <= TAX_YEARS[year];

function form1040(family: Family): PriorYearForm1040FactValue {
  const { taxpayer, spouse, dependents = [], lastYear } = family;
  const { street, apt, city, state, zip } = inYear(family.address, "lastYear");
  const filingStatus = inYear(family.filingStatus, "lastYear");
  const person = (who: "taxpayer" | "spouse", { first, last, occupation, dob }: Person) => ({
    firstName: first,
    lastName: last,
    ssn: ssnOf(family, who),
    occupation,
    ...(bornBeforeJan2Of(dob, RETURN_YEAR - 64) && { bornBeforeThreshold: true }),
  });
  const claimed = dependents.filter((person) => claimedIn("lastYear", person));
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
        ssn: ssnOf(family, first),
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
  const form540: PriorYearForm540FactValue | undefined = lastYear.form540 && {
    returnYear: RETURN_YEAR,
    returnForm: "540",
    filingStatus: inYear(family.filingStatus, "lastYear"),
    lines: lastYear.form540,
  };
  const schedule = (lines: object | undefined) => lines && { returnYear: RETURN_YEAR, ...lines };
  const facts: Array<[key: string, value: unknown]> = [
    [PRIOR_YEAR_RETURN_KEYS.form1040, form1040(family)],
    [PRIOR_YEAR_RETURN_KEYS.schedule1, schedule(lastYear.schedule1)],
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

/* return2024.ts lists forms 1099 on Schedule B. A K-1's interest and dividends are rows there too. */
function k1OnScheduleB({ form, printedName, onReturn, source }: FamilyDocument): FactDraft[] {
  if (!form.startsWith("k-1")) return [];
  const { interestPayers: box1, dividendPayers: box1a, line3a: box1b } = onReturn;
  const payer = { payerName: `From K-1: ${printedName}`, payerTin: source.issuer.tin };
  const category = "investment_income";
  return [
    ...(box1 ? one(category, makeInterestFactKey(`k-1-${source.id}`), { ...payer, box1 }) : []),
    ...(box1a
      ? one(category, makeDividendFactKey(`k-1-${source.id}`), { ...payer, box1a, box1b })
      : []),
  ];
}

/** What return2024.ts takes to draw the 2024 return as a PDF (its type Return2024). */
export function return2024Input(family: Family) {
  const { taxpayer, spouse, dependents = [], lastYear } = family;
  const {
    form1040: lines,
    schedule1,
    schedule2,
    schedule3,
    scheduleA,
    scheduleD,
    other,
  } = lastYear;
  const forms = { form1040: lines, schedule1, schedule2, schedule3, scheduleA, scheduleD, other };
  const { street, apt, city, state, zip } = inYear(family.address, "lastYear");
  return {
    filingStatus: inYear(family.filingStatus, "lastYear"),
    taxpayer: { ...taxpayer, ssn: ssnOf(family, "taxpayer") },
    ...(spouse && { spouse: { ...spouse, ssn: ssnOf(family, "spouse") } }),
    dependents: dependents
      .filter((person) => claimedIn("lastYear", person))
      .map((person) => ({ ...person, ssn: ssnOf(family, person.first) })),
    address: { street, apt, city, state, zip },
    lastYear: Object.fromEntries(Object.entries(forms).filter(([, typed]) => typed !== undefined)),
    documents: familyDocuments(family, "lastYear").flatMap((document) => [
      ...document.facts,
      ...k1OnScheduleB(document),
    ]),
    print: lastYear.packet,
  };
}
