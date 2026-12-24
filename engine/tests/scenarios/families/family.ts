/*
 * The format of a family: two linked tax years of one made-up household, in one
 * recipe file. README.md says how to write one, and defineFamily.ts makes a
 * scenario of it.
 */

import type {
  DependentFactValue,
  PriorYearBusinessCarryover,
  PriorYearForm1040Lines,
  PriorYearForm540Lines,
  PriorYearK1Carryover,
  PriorYearRentalCarryover,
  PriorYearSchedule1FactValue,
  PriorYearSchedule2FactValue,
  PriorYearSchedule3FactValue,
  PriorYearScheduleAFactValue,
  PriorYearScheduleDFactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import type { FilingStatus } from "../../../src/values.js";
import type { Scenario } from "../../types.js";
import type { LayoutName } from "./formTypes.js";
import type { Authored, FactDraft, FormType } from "./formTypeSpec.js";
import { ISSUERS, type Issuer, type IssuerId } from "./issuers.js";
import type { Print2024 } from "./return2024.js";
import type { DocumentLine } from "./return2024Documents.js";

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
  /** The app records nothing from it: `answers` hold what it says (the Form 1098 of a rental). */
  noFacts?: boolean;
  /**
   * What the app first reads in boxes of this year's document: `{ box2: 8412.16 }`. It changes the
   * facts before the filer is asked and nothing else: the page and the return in the end are right.
   */
  misread?: Partial<Authored<Form>>;
  /** Why the year-over-year check asks nothing about `misread`. Without it, it must ask. */
  unnoticed?: string;
  /** Why boxes that look wrong together are right. It turns off the rules of checkDocuments.ts for this source. */
  unusual?: string;
  /** The image made of it outside the repo. */
  quality?: ImageQuality;
}
type AnyOptions = Omit<SourceOptions<FormType>, "layout" | "misread"> & {
  layout?: string;
  misread?: object;
};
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

/** What else makes the refund of Form 540, which the facts have no line for. */
export interface OtherLines540 {
  /** Estimated payments. */
  line72?: number;
  /** The three credits of form FTB 3514: earned income, young child, foster youth. */
  line75?: number;
  line76?: number;
  line77?: number;
  /** Use tax, and the penalty for a month without health coverage. */
  line91?: number;
  line92?: number;
}

/** The 2024 return: typed by hand from a checked calculation, never worked out here. */
export interface LastYearReturn {
  /** A blank line is left out, as the reader does. */
  form1040: PriorYearForm1040Lines & { line6a?: number };
  /** `line8a` is a net operating loss carried in, below zero. The facts have no line for it. */
  schedule1?: Lines<PriorYearSchedule1FactValue> & { line8a?: number };
  schedule2?: Lines<PriorYearSchedule2FactValue>;
  schedule3?: Lines<PriorYearSchedule3FactValue> & { line2?: number; line3?: number };
  scheduleA?: Lines<PriorYearScheduleAFactValue>;
  scheduleD?: Lines<PriorYearScheduleDFactValue>;
  form540?: PriorYearForm540Lines & OtherLines540;
  /** The user keeps copies of the W-2s and 1099-Rs with it. Without them it names no employer. */
  copiesInPacket?: boolean;
  hasHouseholdEmployee?: boolean;
  hasDigitalAssets?: boolean;
  /** The country of a foreign account. */
  foreignAccount?: string;
  /** What each K-1 carries to 2025, by source id. The K-1s themselves are listed anyway. */
  k1s?: Record<string, Omit<PriorYearK1Carryover, "entityName" | "ein" | "entityType">>;
  rentals?: PriorYearRentalCarryover[];
  businesses?: PriorYearBusinessCarryover[];
  /** The other `prior_year_return.*` facts: form_8606.*, nol, charitable_carryover, ... */
  other?: FactDraft[];
  /**
   * Draws this return as a PDF (render.ts --out): {} for a plain one. `preparer` adds a cover letter
   * and a page of W-2s and 1099-Rs, and masks the numbers. There is none for California.
   */
  packet?: Omit<Print2024, "digitalAssets" | "foreignAccount">;
  /** Why the tax is not that of the tables: Form 8615, the Schedule D Tax Worksheet, Schedule J. */
  otherTaxMethod?: string;
  /**
   * An amount on the return that no document in the recipe shows, and why. `payer` is the name that
   * Schedule B gives it: the buyer who pays off a private note. `line7` is a gain, such as the
   * year's part of a sale paid in installments.
   */
  noDocument?: Partial<
    Record<DocumentLine | "line7", { amount: number; why: string; payer?: string }>
  >;
}

export interface Family {
  name: string;
  /** 1 to 45. It owns SSNs 400-00-(9100 + 20(n-1)) and up, and tax IDs 00-009nn00 to 00-009nn99. */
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
  /** What the filer tells only when the year-over-year check asks. It goes over `answers`. */
  answersWhenAsked?: FactDraft[];
  /** Over the usual ones. */
  decisions?: Record<string, unknown>;
  /** What an answer to the check changes in them: called a full-year resident, he moved in June. */
  decisionsWhenAsked?: Record<string, unknown>;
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
  /** Field id → what the engine gets wrong, and the text that proves it. The amount above stays. */
  engineErrors?: Record<string, string>;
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
  /** The facts before the late documents, a misread one as it was read. `facts` holds every document. */
  early: TaxFactRow[];
  /** The decisions before the filer is asked. `decisions` holds the right ones. */
  earlyDecisions: Scenario["decisions"];
}
