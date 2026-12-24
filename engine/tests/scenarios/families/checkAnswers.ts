/* Whether what the author typed beside the documents has names that something reads. */

import { sum } from "../../../src/money.js";
import { LINE_RULES } from "../../../src/yearOverYear/lines.js";
import { yearOverYearSlug } from "../../../src/yearOverYear/payerNames.js";
import type { Family, FamilyScenario } from "./family.js";
import { documentsOfBothYears } from "./familyDocuments.js";
import type { FormType } from "./formTypeSpec.js";
import { categoryOf, isKnownKey } from "./knownKeys.js";

const isWordOrNumber = (value: unknown): boolean =>
  typeof value === "string" && /^(yes|no|true|false|[\d,]*\.?\d+)$/i.test(value);

function answerProblems(family: Family): string[] {
  const { answers, answersWhenAsked = [], decisions = {}, lastYear } = family;
  const typed = [...answers, ...answersWhenAsked, ...(lastYear.other ?? [])];
  const keys = typed.map(([, key]) => key);
  /*
   * A payer's usual name in a key of the same kind ("k1.", "account."): the credit of a state's
   * K-1 also names the entity, and no document gives it.
   */
  const kindOf = (key: string) => key.split(".")[0];
  const given = new Set(
    documentsOfBothYears(family).flatMap(({ facts, source: { issuer } }) =>
      facts.map(([, key]) => `${kindOf(key)} ${issuer.name}`),
    ),
  );
  const payerOf = (value: unknown): string =>
    Object.entries((value ?? {}) as object).find(([part]) =>
      /^(payer|employer|entity|lender|filer|broker)Name$/.test(part),
    )?.[1] as string;
  return [
    ...keys
      .filter((key) => !isKnownKey(key))
      .map((key) => `no fact has the key ${key} (src/facts/kinds/)`),
    ...typed
      .filter(([category, key]) => (categoryOf(key) ?? category) !== category)
      .map(
        ([category, key]) =>
          `${key} is read in the category "${categoryOf(key)}", not "${category}"`,
      ),
    ...typed
      .filter(([, , value]) => isWordOrNumber(value))
      .map(([, key, value]) => `${key} is the text "${value}": type a number, true or false`),
    ...[...answers, ...answersWhenAsked]
      .filter(([, key, value]) => given.has(`${kindOf(key)} ${payerOf(value)}`))
      .map(([, key]) => `${key} repeats a document of the recipe: its source gives the fact`),
    ...Object.keys(decisions)
      .filter((key) => !isKnownKey(key))
      .map((key) => `no form reads the decision ${key}`),
    ...answersWhenAsked
      .filter(([, key, value]) =>
        answers.some(([, other, same]) => other === key && same === value),
      )
      .map(([, key]) => `${key} has the same value in answers and in answersWhenAsked`),
  ];
}

/* lastYear.k1s goes by source id, and last year's carryover of a K-1 needs last year's K-1. */
const carriedProblems = ({ sources, lastYear }: Family): string[] =>
  Object.keys(lastYear.k1s ?? {})
    .filter(
      (id) =>
        !sources.some((each) => each.id === id && each.form.startsWith("k-1") && each.lastYear),
    )
    .map((id) => `lastYear.k1s has ${id}: no source of that id has a 2024 K-1`);

/* Form 2441 line 2 asks what was paid for each person: a part of what the providers got. */
function careProblems({ sources, answers }: Family): string[] {
  const amountIn = (part: string, field: string) =>
    sum(
      ...answers
        .filter(([, key]) => key.startsWith(`dependent_care.${part}.`))
        .map(([, , value]) => (value as Record<string, number>)[field]),
    );
  const statements = sources.filter(({ form }) => form === "care-statement");
  const received = sum(
    amountIn("provider", "amountPaid"),
    ...statements.map(({ thisYear }) => (thisYear as { amountPaid?: number })?.amountPaid),
  );
  const claimed = amountIn("qualifying_person", "expensesPaid");
  if (claimed <= received) return [];
  return [`answers claim ${claimed} of child care, and the providers got ${received}`];
}

/*
 * The forms tied to a business or a rental are copies of money that its answer holds: the
 * return reads the answer alone, so nothing else sees a form with more on it. A payment by
 * card can be on a Form 1099-K and on a Form 1099-NEC, so each kind is held by itself.
 */
const RECEIPTS: Array<[form: FormType, box: string, of: string, field: string]> = [
  ["1099-nec", "box1", "business", "grossReceipts"],
  ["1099-k", "box1a", "business", "grossReceipts"],
  ["1099-misc", "box1", "rental.property", "rentsReceived"],
  ["1099-misc", "box2", "rental.property", "royaltiesReceived"],
];
function receiptProblems({ sources, answers, answersWhenAsked = [] }: Family): string[] {
  const told = new Map([...answers, ...answersWhenAsked].map(([, key, value]) => [key, value]));
  return [...told].flatMap(([key, value]) =>
    RECEIPTS.flatMap(([form, box, of, field]) => {
      const onForms = sum(
        ...sources
          .filter((each) => each.form === form && each.thisYear && !each.options.unusual)
          .map(({ thisYear }) => thisYear as Record<string, unknown>)
          .filter((year) => key === `${of}.${String(year.businessId ?? year.rentalPropertyId)}`)
          .map((year) => year[box] as number | undefined),
      );
      const received = (value as Record<string, number | undefined> | null)?.[field] ?? 0;
      return onForms <= received
        ? []
        : [`${key} has ${field} ${received}, and its Forms ${form} have ${onForms} in ${box}`];
    }),
  );
}

const FAMILIES_OF_FORMS = [
  "investment",
  "k1",
  "wages",
  "retirement",
  "childcare",
  "rental",
  "business",
] as const;
const HOUSEHOLD = [
  "state",
  "home",
  "joint_split",
  "new_spouse",
  "employee",
  "foreign_accounts",
  "marketplace",
];
const NOTES = [
  "job_change",
  "small_source",
  "deduction_method",
  "result",
  "status",
  "community_property",
];
/* A question that was not asked, by its id: "note.on_file.line.mortgage_interest". */
const ABOUT_ANOTHER = ["not_asked", "on_file"];

/* The names that an id may end in: a payer's or a person's, as the check writes them. */
function idProblem(family: Family, id: string): string | undefined {
  const [kind = "", part = "", ...rest] = id.split(".");
  const isOf = (group: Parameters<typeof yearOverYearSlug>[0], names: string[], text: string) => {
    const known = names.map((name) => yearOverYearSlug(group, name));
    const found = known.some((name) => text === name || text.startsWith(`${name}.`));
    return found ? undefined : `${id} names nobody: ${[...new Set(known)].sort().join(", ")}`;
  };
  const people = (family.dependents ?? []).map(({ first, last }) => `${first} ${last}`);
  switch (kind) {
    case "line":
      return id in LINE_RULES ? undefined : `${id} is no line of the check (yearOverYear/lines.ts)`;
    case "household":
      if (part === "dependent") return isOf("person", people, rest.join("."));
      return HOUSEHOLD.includes(part) ? undefined : `${id} is no id of the check`;
    case "note":
      if (part === "child_turned_17") return isOf("person", people, rest.join("."));
      if (ABOUT_ANOTHER.includes(part)) return idProblem(family, rest.join("."));
      return NOTES.includes(part) ? undefined : `${id} is no note`;
    case "carry":
      return undefined;
    case "form": {
      const group = FAMILIES_OF_FORMS.find((name) => name === part);
      if (!group) return `${id} is no id of the check`;
      const { rentals = [], businesses = [], noDocument = {} } = family.lastYear;
      const others = [...rentals, ...businesses].flatMap((item) =>
        Object.values(item).filter((text): text is string => typeof text === "string"),
      );
      const names = documentsOfBothYears(family).map(({ printedName }) => printedName);
      const undocumented = Object.values(noDocument).flatMap(({ payer }) => payer ?? []);
      return isOf(group, [...names, ...others, ...undocumented], rest.join("."));
    }
    default:
      return `${id} is no id of the check`;
  }
}

function lastYearCheckProblems({ family, lastYearCheck }: FamilyScenario): string[] {
  const { mustAsk, mustNotAsk, explained = [] } = lastYearCheck;
  const ids = [...mustAsk, ...mustNotAsk, ...explained].map(({ id }) => id);
  const outcomes = new Set(mustAsk.map(({ answer }) => answer.outcome));
  const late = family.sources.filter(({ options }) => options.late);
  const isLate = late.some(({ thisYear }) => thisYear);
  const misread = family.sources.filter(({ options }) => options.misread && !options.unnoticed);
  const isToldLater =
    (family.answersWhenAsked ?? []).length > 0 ||
    family.decisionsWhenAsked !== undefined ||
    misread.length > 0;
  return [
    ...ids.flatMap((id) => idProblem(family, id) ?? []),
    ...ids.filter((id, index) => ids.indexOf(id) < index).map((id) => `${id} is listed twice`),
    ...late
      .filter(({ thisYear }) => !thisYear)
      .map(({ id, form }) => `${id}-${form} is late, and has no 2025 document to arrive`),
    /* One question can bring an amount and the form that goes with it. */
    ...(isLate && !outcomes.has("document_arrives") && !outcomes.has("new_fact")
      ? [
          "a document is late: lastYear.ts needs its question, with the outcome document_arrives, or new_fact when an answer brings it",
        ]
      : []),
    ...(!isLate && outcomes.has("document_arrives")
      ? ["lastYear.ts has the outcome document_arrives, and no 2025 document is late"]
      : []),
    ...(isToldLater && !outcomes.has("new_fact")
      ? [
          "answersWhenAsked, or a misread document, needs a question in lastYear.ts with the outcome new_fact",
        ]
      : []),
    ...(!isToldLater && outcomes.has("new_fact")
      ? ["lastYear.ts has the outcome new_fact: its fact belongs in answersWhenAsked"]
      : []),
  ];
}

/** What is wrong with the answers, the decisions and lastYear.ts: a sentence for each problem. */
export const typedProblems = (scenario: FamilyScenario): string[] => [
  ...answerProblems(scenario.family),
  ...carriedProblems(scenario.family),
  ...careProblems(scenario.family),
  ...receiptProblems(scenario.family),
  ...lastYearCheckProblems(scenario),
];
