/* The documents of a family: from a source in the recipe to a value object, its facts and its page. */

import type { DocumentParties, DrawLayout } from "../documents/layout.js";
import type { ByYear, Family, Person, Source } from "./family.js";
import { formType } from "./formTypes.js";
import {
  slugify,
  type FactDraft,
  type FormType,
  type People,
  type Recipient,
} from "./formTypeSpec.js";
import { ssnAt } from "./issuers.js";

export type Year = keyof ByYear<unknown>;
export const TAX_YEARS: ByYear<number> = { lastYear: 2024, thisYear: 2025 };

const byYear = (item: object): item is ByYear<unknown> => "lastYear" in item;

/** The year's value of what may differ between the years. */
export const inYear = <Item>(item: Item | ByYear<Item>, year: Year): Item =>
  typeof item === "object" && item !== null && byYear(item) ? item[year] : (item as Item);

/** The spouse on the year's return: nobody before a marriage or after a divorce. */
export const spouseIn = (family: Family, year: Year): Person | undefined =>
  inYear(family.filingStatus, year).startsWith("married") ? family.spouse : undefined;

/** The family's own SSNs: the taxpayer's, the spouse's, then one for each dependent. */
export function ssnOf(family: Family, who: string): string {
  const people = ["taxpayer", "spouse", ...(family.dependents ?? []).map(({ first }) => first)];
  const place = people.indexOf(who);
  if (place < 0) throw new Error(`${family.name}: nobody is called ${who}`);
  return ssnAt(family.number, place);
}

/* An account keeps its number from year to year. */
function accountNumberOf(family: Family, source: Source): string {
  let hash = 0;
  for (const letter of `${family.name}/${source.id}`) {
    hash = (hash * 31 + letter.charCodeAt(0)) % 1_000_000_007;
  }
  const digits = String(hash).padStart(10, "0");
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

/** The filer or the dependent whom a document is made out to. A joint one has the taxpayer's number. */
export function personOf(family: Family, { options }: Source): Omit<Person, "occupation"> {
  const { to = "taxpayer" } = options;
  const person =
    to === "taxpayer" || to === "joint"
      ? family.taxpayer
      : to === "spouse"
        ? family.spouse
        : family.dependents?.find(({ first }) => first === to);
  if (!person || (to === "joint" && !family.spouse)) {
    const names = [
      "taxpayer",
      "spouse",
      "joint",
      ...(family.dependents ?? []).map(({ first }) => first),
    ];
    throw new Error(`${family.name}: no recipient "${to}": to is one of ${names.join(", ")}`);
  }
  return person;
}

function recipientOf(family: Family, source: Source, year: Year): Recipient {
  const { to = "taxpayer", oldAddress } = source.options;
  const { spouse } = family;
  const joint = to === "joint";
  const person = personOf(family, source);
  const tin = ssnOf(family, joint ? "taxpayer" : to);
  const { first, last } = person;
  const home = inYear(family.address, oldAddress ? "lastYear" : year);
  return {
    first,
    last,
    name: [person, ...(joint && spouse ? [spouse] : [])]
      .map((each) => `${each.first} ${each.last}`)
      .join(" & "),
    tin,
    address: {
      line1: home.street,
      line2: home.apt,
      city: home.city,
      state: home.state,
      zip: home.zip,
    },
  };
}

export interface FamilyDocument {
  source: Source;
  form: FormType;
  taxYear: number;
  /** "Form W-2, Marrowfield Supply Co." */
  title: string;
  /** In the family's docs folder. A late document is in docs/late. */
  file: string;
  /** What the document says, with every name and number. */
  value: object;
  printedName: string;
  parties: DocumentParties;
  layoutName: string;
  layout: DrawLayout<object>;
  facts: FactDraft[];
  decisions: Record<string, unknown>;
}

/** One source's document in one year, or nothing in a year it has none. */
export function familyDocument(
  family: Family,
  source: Source,
  year: Year,
): FamilyDocument | undefined {
  const { form, id, issuer, options } = source;
  const typed = source[year];
  if (!typed) return undefined;
  const type = formType(form);
  const printedName = options.printedAs?.[year] ?? issuer.name;
  const recipient = recipientOf(family, source, year);
  const accountNumber = accountNumberOf(family, source);
  const filer = (["taxpayer", "spouse"] as const).find((who) => who === (options.to ?? "taxpayer"));
  const owner = spouseIn(family, year) && filer;
  const joint = options.to === "joint";
  const people: People = {
    ...{ issuer, printedName, recipient, accountNumber, owner, joint },
    ssnOf: (who) => ssnOf(family, who),
  };
  const value = { ...typed, ...type.people(people, typed) };
  /* The app names a payer by the printed name. */
  const slug = options.id ?? slugify(printedName);
  const { street, city, state, zip, phone, tin, fiduciary } = issuer;
  const { line1, line2, ...place } = recipient.address;
  const [firstLayout = ""] = Object.keys(type.layouts);
  const layoutName: string = options.layout ?? firstLayout;
  const layout = type.layouts[layoutName];
  if (!layout) throw new Error(`${family.name}: ${form} has no layout ${layoutName}`);
  return {
    source,
    form,
    taxYear: TAX_YEARS[year],
    title: `${type.title}, ${printedName}`,
    file: `${options.late && year === "thisYear" ? "late/" : ""}${id}-${form}.pdf`,
    value,
    printedName,
    parties: {
      issuer: { street, cityStateZip: `${city}, ${state} ${zip}`, phone, tin, fiduciary },
      recipient: {
        name: recipient.name,
        tin: recipient.tin,
        street: [line1, line2].filter(Boolean).join(" "),
        cityStateZip: `${place.city}, ${place.state} ${place.zip}`,
      },
      accountNumber,
    },
    layoutName,
    layout,
    facts: options.noFacts ? [] : type.facts(value, slug, people),
    decisions: type.decisions?.(value) ?? {},
  };
}

/** Every document of one year, in the recipe's order. */
export const familyDocuments = (family: Family, year: Year): FamilyDocument[] =>
  family.sources.flatMap((source) => familyDocument(family, source, year) ?? []);

/** Every document of 2024, then of 2025. */
export const documentsOfBothYears = (family: Family): FamilyDocument[] =>
  (["lastYear", "thisYear"] as const).flatMap((year) => familyDocuments(family, year));
