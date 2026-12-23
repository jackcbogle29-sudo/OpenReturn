/*
 * A family: two linked tax years of one made-up household, in one recipe file.
 * README.md says how to write one. defineFamily() turns the recipe into a normal
 * scenario, so every test and script runs on it.
 */

import {
  FILER_ITIN_KEYS,
  makeDependentFactKey,
  SPOUSE_KEYS,
  type DependentFactValue,
  type PriorYearBusinessCarryover,
  type PriorYearForm1040Lines,
  type PriorYearForm540Lines,
  type PriorYearK1Carryover,
  type PriorYearRentalCarryover,
  type PriorYearSchedule1FactValue,
  type PriorYearSchedule2FactValue,
  type PriorYearSchedule3FactValue,
  type PriorYearScheduleAFactValue,
  type PriorYearScheduleDFactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { FORMS } from "../../../src/registry.js";
import type { FilingStatus } from "../../../src/values.js";
import { decisionRow } from "../../helpers/fixtureBuilders.js";
import type { Scenario, ScenarioForm } from "../../types.js";
import { familyDocuments, inYear, ssnOf, TAX_YEARS } from "./familyDocuments.js";
import type { LayoutName } from "./formTypes.js";
import {
  slugify,
  type Authored,
  type DocumentLine,
  type FactDraft,
  type FormType,
} from "./formTypeSpec.js";
import { ISSUERS, type Issuer, type IssuerId } from "./issuers.js";
import { claimedIn, lastYearFacts } from "./lastYearFacts.js";

export type ByYear<Item> = { lastYear: Item; thisYear: Item };
export type ImageQuality = "digital" | "scan" | "photo" | "hard-photo" | "fuzzy" | "fax";

export interface Person {
  first: string;
  last: string;
  dob: string; // MM/DD/YYYY
  occupation: string;
}
export interface Address {
  street: string;
  apt?: string;
  city: string;
  state: string;
  zip: string;
  /** Form 540 asks for it. */
  county?: string;
}
export interface Dependent extends Omit<Person, "occupation"> {
  /** As Form 1040 prints it: "Daughter", "Son", "Parent". */
  relationship: string;
  /** False for a year in which the return does not claim the person. */
  onReturn?: Partial<ByYear<boolean>>;
  /** Over the usual answers for 2025: lived here all year, a citizen, no student. */
  answers?: Partial<DependentFactValue>;
}

/* What a year adds: every value that `both` leaves out. It may also change one. */
type Rest<All, Both> = Omit<All, keyof Both> & Partial<All>;
type NoOther<Both, All> = Both & Record<Exclude<keyof Both, keyof All>, never>;

export interface SourceOptions<Form extends FormType> {
  layout?: LayoutName<Form>;
  /** Whose document it is: a filer (the default is the taxpayer), both, or a dependent by first name. */
  to?: "taxpayer" | "spouse" | "joint" | (string & {});
  /** This year's document has not arrived when the year-over-year check first runs. */
  late?: boolean;
  /** How the issuer's name is printed: one of its `spellings`. */
  printedAs?: Partial<ByYear<string>>;
  /** Sent to last year's address: the issuer never heard of the move. */
  oldAddress?: boolean;
  /** A second document of one kind from one issuer needs its own id. */
  id?: string;
  /** The image made of it outside the repo. */
  quality?: ImageQuality;
}
type AnyOptions = Omit<SourceOptions<FormType>, "layout"> & { layout?: string };
export interface Source {
  form: FormType;
  id: string;
  issuer: Issuer;
  options: AnyOptions;
  lastYear?: object;
  thisYear?: object;
}

/**
 * One payer's form, in one year or both. Leave out the year before it began or
 * after it ended. Names, addresses and tax IDs come from the issuer and the family.
 */
export function source<
  Form extends FormType,
  const Both extends Partial<Authored<Form>> = Record<never, never>,
>(
  form: Form,
  issuer: IssuerId | Issuer,
  years: {
    both?: NoOther<Both, Authored<Form>>;
    lastYear?: Rest<Authored<Form>, Both>;
    thisYear?: Rest<Authored<Form>, Both>;
  },
  options: SourceOptions<Form> = {},
): Source {
  const from = typeof issuer === "string" ? ISSUERS[issuer] : issuer;
  const values = (year: object | undefined) => (year ? { ...years.both, ...year } : undefined);
  return {
    form,
    id: options.id ?? from.id,
    issuer: from,
    options,
    lastYear: values(years.lastYear),
    thisYear: values(years.thisYear),
  };
}

type Lines<Fact> = Omit<Fact, "returnYear">;

/** The 2024 return: typed by hand from a checked calculation, never worked out here. */
export interface LastYearReturn {
  /** A blank line is left out, as the reader does. */
  form1040: PriorYearForm1040Lines & { line6a?: number };
  schedule1?: Lines<PriorYearSchedule1FactValue> & { line19a?: number };
  schedule2?: Lines<PriorYearSchedule2FactValue>;
  schedule3?: Lines<PriorYearSchedule3FactValue> & { line2?: number; line3?: number };
  scheduleA?: Lines<PriorYearScheduleAFactValue>;
  scheduleD?: Lines<PriorYearScheduleDFactValue>;
  form540?: PriorYearForm540Lines;
  /** The packet holds copies of the W-2s and 1099-Rs. Without them the return names no employer. */
  copiesInPacket?: boolean;
  hasHouseholdEmployee?: boolean;
  hasForeignAccounts?: boolean;
  hasDigitalAssets?: boolean;
  /** What each K-1 carries to 2025, by source id. The K-1s themselves are listed anyway. */
  k1s?: Record<string, Omit<PriorYearK1Carryover, "entityName" | "ein" | "entityType">>;
  rentals?: PriorYearRentalCarryover[];
  businesses?: PriorYearBusinessCarryover[];
  /** The other `prior_year_return.*` facts: form_8606.*, nol, charitable_carryover, ... */
  other?: FactDraft[];
  /** Draws this return as a PDF (render.ts --out). It holds what return2024.ts calls `print`; {} for a plain one. */
  packet?: object;
  /** An amount on the return that no document in the recipe shows, and why. */
  noDocument?: Partial<
    Record<DocumentLine | "line1z" | "line2b" | "line3b", { amount: number; why: string }>
  >;
}

export interface Family {
  name: string;
  /** 1 to 24. It owns SSNs 400-00-(9100 + 20(n-1)) and up, and tax IDs 00-009nn00 to 00-009nn99. */
  number: number;
  /** Two or three sentences. The first is the scenario's description. */
  story: string;
  taxpayer: Person;
  spouse?: Person;
  dependents?: Dependent[];
  phone: string; // 555-01xx
  address: Address | ByYear<Address>;
  filingStatus: FilingStatus | ByYear<FilingStatus>;
  sources: Source[];
  /** What the filer tells for 2025 and no document prints. */
  answers: FactDraft[];
  /** Over the usual ones. */
  decisions?: Record<string, unknown>;
  lastYear: LastYearReturn;
}

export type Confirmed = "taxcalc" | "tenforty" | "policyengine" | { cite: string; work: string };

/** The expected return. A checker who has not seen the engine's numbers writes it. */
export interface FamilyExpected {
  /** Every form this return must file, and no other. */
  files: string[];
  /** Engine field id → the amount and what confirmed it. */
  lines: Record<string, [amount: number, ...Confirmed[]]>;
  /** Field ids that nothing outside the engine confirms. */
  notConfirmed?: string[];
}

/** What the year-over-year check must do with this family, before the late documents arrive. */
export interface ExpectedLastYearCheck {
  /** What a careful preparer must ask, one entry for each root cause. */
  mustAsk: Array<{
    /** The id the check gives it: "form.investment.first-prairie-bank". */
    id: string;
    /** What in the return changes with the answer. */
    why: string;
    answer: {
      says: string;
      outcome: "document_arrives" | "expected_change" | "new_fact" | "not_sure";
    };
  }>;
  /** Changes that must not be asked, with the reason each is normal. */
  mustNotAsk: Array<{ id: string; why: string }>;
  /** Shown as explained, not asked. */
  explained?: Array<{ id: string; because: string }>;
}

export interface FamilyScenario extends Scenario {
  family: Family;
  expected: FamilyExpected;
  lastYearCheck: ExpectedLastYearCheck;
  /** The facts before the late documents. `facts` holds every document. */
  early: TaxFactRow[];
}

const TAX_YEAR = TAX_YEARS.thisYear;
const USE_TAX = "use_tax.owed_amount";

function identityFacts(family: Family): FactDraft[] {
  const { taxpayer, spouse, phone } = family;
  const { street, apt, city, state, zip, county } = inYear(family.address, "thisYear");
  const facts: Record<string, unknown> = {
    "identity.name.first": taxpayer.first,
    "identity.name.last": taxpayer.last,
    "identity.ssn": ssnOf(family, "taxpayer"),
    [FILER_ITIN_KEYS.taxpayer]: false,
    "identity.dob": taxpayer.dob,
    "identity.occupation": taxpayer.occupation,
    "identity.phone": phone,
    "identity.address.street": street,
    "identity.address.apt": apt,
    "identity.address.city": city,
    "identity.address.state": state,
    "identity.address.zip": zip,
    "identity.address.county": county,
    ...(spouse && {
      [SPOUSE_KEYS.firstName]: spouse.first,
      [SPOUSE_KEYS.lastName]: spouse.last,
      [SPOUSE_KEYS.ssn]: ssnOf(family, "spouse"),
      [FILER_ITIN_KEYS.spouse]: false,
      [SPOUSE_KEYS.dob]: spouse.dob,
      [SPOUSE_KEYS.occupation]: spouse.occupation,
    }),
  };
  return Object.entries(facts)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ["identity", key, value]);
}

const dependentFacts = (family: Family): FactDraft[] =>
  (family.dependents ?? [])
    .filter((person) => claimedIn("thisYear", person))
    .map((person) => {
      const { first, last, dob, relationship, answers } = person;
      const value: DependentFactValue = {
        firstName: first,
        lastName: last,
        ssn: ssnOf(family, first),
        relationship,
        dob,
        monthsLivedWithYou: 12,
        livedInUs: true,
        usCitizenOrResident: true,
        fullTimeStudent: false,
        permanentlyDisabled: false,
        ...answers,
      };
      return ["dependents", makeDependentFactKey(slugify(`${first} ${last}`)), value];
    });

/* What most families answer alike. A recipe's `decisions` go over these. */
function usualDecisions(family: Family): Record<string, unknown> {
  const inCalifornia = inYear(family.address, "thisYear").state === "CA";
  const noUseTax = family.answers.some(([, key, value]) => key === USE_TAX && value === 0);
  return {
    "decisions.scope.must_file_federal": true,
    "decisions.scope.filing_status": inYear(family.filingStatus, "thisYear"),
    "decisions.scope.has_digital_assets": false,
    "decisions.scope.has_reportable_sales": false,
    "decisions.scope.has_foreign_financial_account": false,
    "decisions.scope.has_foreign_trust": false,
    "decisions.scope.must_file_8997": false,
    "decisions.itemize_vs_standard": "standard",
    "decisions.refund.refund_full_overpayment_federal": true,
    "decisions.scope.must_file_ca_540": inCalifornia,
    "decisions.scope.ca_residency": inCalifornia ? "full_year" : "non_resident",
    ...(inCalifornia && {
      "decisions.scope.mailing_same_as_principal_residence": true,
      ...(noUseTax && { "decisions.scope.use_tax_zero_reason": "no_use_tax_owed" }),
      "decisions.refund.refund_full_overpayment_ca": true,
    }),
  };
}

const formOrder = new Map(FORMS.map(({ formId }, index) => [formId, index]));

/* The expected lines, by form, in the order of the registry. */
const expectedForms = ({ files, lines }: FamilyExpected): ScenarioForm[] =>
  [...files]
    .sort((one, other) => (formOrder.get(one) ?? 0) - (formOrder.get(other) ?? 0))
    .map((formId) => ({
      formId,
      expected: {
        engineFields: Object.fromEntries(
          Object.entries(lines)
            .filter(([fieldId]) => fieldId.startsWith(`${formId}.`))
            .map(([fieldId, [amount]]) => [fieldId, amount]),
        ),
        renderedText: {},
        renderedBlank: [],
        renderedChecked: [],
      },
    }));

/** The recipe, its expected return and what the year-over-year check must ask, as one scenario. */
export function defineFamily(
  family: Family,
  expected: FamilyExpected,
  lastYearCheck: ExpectedLastYearCheck,
): FamilyScenario {
  const userId = `${family.name}-family`;
  const row = ([category, key, value]: FactDraft, sourceNote: string): TaxFactRow => ({
    ...{ id: `f-${key}`, userId, taxYear: TAX_YEAR, category, key, value, sourceNote },
    createdAt: "2026-02-20T00:00:00Z",
  });
  const documents = familyDocuments(family, "thisYear");
  const documentRows = documents.flatMap(({ source: { options }, facts, file, title }) =>
    facts.map((fact) => ({ late: options.late, row: row(fact, `${title} (docs/${file}).`) })),
  );
  const early = [
    ...[...identityFacts(family), ...dependentFacts(family), ...family.answers].map((fact) =>
      row(fact, "The filer's answer."),
    ),
    ...lastYearFacts(family).map((fact) => row(fact, "Last year's return.")),
    ...documentRows.filter(({ late }) => !late).map((entry) => entry.row),
  ];
  const facts = [...early, ...documentRows.filter(({ late }) => late).map((entry) => entry.row)];
  const twice = facts.find(({ key }, index) => facts.findIndex((fact) => fact.key === key) < index);
  if (twice) throw new Error(`${family.name}: two facts have the key ${twice.key}`);
  const decisions = {
    ...usualDecisions(family),
    ...Object.assign({}, ...documents.map((document) => document.decisions)),
    ...family.decisions,
  };
  return {
    name: family.name,
    description: /^.*?\.(?= |$)/.exec(family.story)?.[0] ?? family.story,
    taxYear: TAX_YEAR,
    verification: "independent",
    userId,
    facts,
    decisions: Object.entries(decisions).map(([key, decision]) =>
      decisionRow({ userId, taxYear: TAX_YEAR, key, decision, rationale: "The family's recipe." }),
    ),
    forms: expectedForms(expected),
    family,
    expected,
    lastYearCheck,
    early,
  };
}
