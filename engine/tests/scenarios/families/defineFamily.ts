/*
 * A family's recipe as a normal scenario, so every test and script runs on it.
 * What most filers answer alike is filled in here.
 */

import {
  FILER_ITIN_KEYS,
  makeDependentFactKey,
  MORTGAGE_KEYS,
  SPOUSE_KEYS,
  type DependentFactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { sum } from "../../../src/money.js";
import { FORMS } from "../../../src/registry.js";
import { decisionRow } from "../../helpers/fixtureBuilders.js";
import type { ScenarioForm } from "../../types.js";
import type { ExpectedLastYearCheck, Family, FamilyExpected, FamilyScenario } from "./family.js";
import {
  familyDocuments,
  inYear,
  spouseIn,
  ssnOf,
  TAX_YEARS,
  type FamilyDocument,
} from "./familyDocuments.js";
import { slugify, type FactDraft } from "./formTypeSpec.js";
import { claimedIn, lastYearFacts } from "./lastYearFacts.js";

const TAX_YEAR = TAX_YEARS.thisYear;
const USE_TAX = "use_tax.owed_amount";

function identityFacts(family: Family): FactDraft[] {
  const { taxpayer, phone } = family;
  const spouse = spouseIn(family, "thisYear");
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
  claimedIn("thisYear", family).map(({ first, last, dob, relationship, answers }) => {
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
  const itemizes = family.decisions?.["decisions.itemize_vs_standard"] === "itemized";
  return {
    "decisions.scope.must_file_federal": true,
    "decisions.scope.filing_status": inYear(family.filingStatus, "thisYear"),
    "decisions.scope.has_digital_assets": false,
    "decisions.scope.has_reportable_sales": false,
    "decisions.scope.has_foreign_financial_account": false,
    "decisions.scope.has_foreign_trust": false,
    "decisions.scope.must_file_8997": false,
    "decisions.itemize_vs_standard": "standard",
    /* With Schedule A decided too, the return asks again when the choice above goes missing. */
    ...(itemizes && { "decisions.scope.must_file_schedule_a": true }),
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

/*
 * The facts of the documents. No two may have one key, except those of a Form
 * 1098: the app holds one, so the interest of several adds up, and the first
 * gives the principal and the date of the loan.
 */
function documentRows(
  name: string,
  documents: FamilyDocument[],
  row: (fact: FactDraft, sourceNote: string) => TaxFactRow,
): TaxFactRow[] {
  const rows = new Map<string, TaxFactRow>();
  for (const { facts, title, file } of documents) {
    for (const fact of facts) {
      const next = row(fact, `${title} (docs/${file}).`);
      const held = rows.get(next.key);
      if (!held) rows.set(next.key, next);
      else if (next.key === MORTGAGE_KEYS.interestForm1098) {
        const sourceNote = `${held.sourceNote} ${next.sourceNote}`;
        rows.set(next.key, { ...held, value: sum(held.value, next.value), sourceNote });
      } else if (!next.key.startsWith("mortgage.")) {
        throw new Error(
          `${name}: ${held.sourceNote} And ${title} (docs/${file}) gives the same fact, ${next.key}: give the second source an id`,
        );
      }
    }
  }
  return [...rows.values()];
}

/* The family's documents as the app first reads them: without the late ones, and with a misread box. */
const firstRead = (family: Family): FamilyDocument[] => {
  const sources = family.sources
    .filter(({ options }) => !options.late)
    .map((source) => ({
      ...source,
      thisYear: source.thisYear && { ...source.thisYear, ...source.options.misread },
    }));
  return familyDocuments({ ...family, sources }, "thisYear");
};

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
  const { answersWhenAsked = [] } = family;
  const told = (answers: FactDraft[]): TaxFactRow[] => [
    ...[...identityFacts(family), ...dependentFacts(family), ...answers].map((fact) =>
      row(fact, "The filer's answer."),
    ),
    ...lastYearFacts(family).map((fact) => row(fact, "Last year's return.")),
  ];
  const corrected = new Set(answersWhenAsked.map(([, key]) => key));
  const inTheEnd = family.answers.filter(([, key]) => !corrected.has(key));
  const facts = [
    ...told([...inTheEnd, ...answersWhenAsked]),
    ...documentRows(family.name, documents, row),
  ];
  const twice = facts.find(({ key }, index) => facts.findIndex((fact) => fact.key === key) < index);
  if (twice) {
    throw new Error(
      `${family.name}: ${twice.key} is in the recipe twice: in answers, in the people of the family or on a document`,
    );
  }
  const decisions = {
    ...usualDecisions(family),
    ...Object.assign({}, ...documents.map((document) => document.decisions)),
    ...family.decisions,
  };
  const decided = (values: Record<string, unknown>) =>
    Object.entries(values).map(([key, decision]) =>
      decisionRow({ userId, taxYear: TAX_YEAR, key, decision, rationale: "The family's recipe." }),
    );
  return {
    name: family.name,
    description: /^.*?\.(?= |$)/.exec(family.story)?.[0] ?? family.story,
    taxYear: TAX_YEAR,
    verification: "independent",
    userId,
    facts,
    decisions: decided({ ...decisions, ...family.decisionsWhenAsked }),
    forms: expectedForms(expected),
    knownMismatches: expected.engineErrors,
    family,
    expected,
    lastYearCheck,
    early: [...told(family.answers), ...documentRows(family.name, firstRead(family), row)],
    earlyDecisions: decided(decisions),
  };
}
