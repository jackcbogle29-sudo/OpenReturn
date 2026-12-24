/* Whether a family's recipe and its pages keep the rules that the types cannot hold. */

import { drawnProblems, leavesOf } from "../../helpers/drawnValues.js";
import type { DrawnValue } from "../documents/draw.js";
import { typedProblems } from "./checkAnswers.js";
import { boxProblems } from "./checkDocuments.js";
import { peopleProblems } from "./checkPeople.js";
import type { FamilyScenario } from "./family.js";
import { familyDocuments, type FamilyDocument } from "./familyDocuments.js";
import { ISSUERS, type Issuer, type IssuerId } from "./issuers.js";

/* The family whose twenty SSNs end at 400-00-9999 (ssnOf in familyDocuments.ts). */
const LAST_NUMBER = 45;
const twoDigits = (number: number): string => String(number).padStart(2, "0");

/* Every number that reads as an ID or a phone must be a made-up one of this family or an issuer. */
function numberProblems(scenario: FamilyScenario): string[] {
  const { family } = scenario;
  const first = 9100 + 20 * (family.number - 1);
  const isOwnSsn = (last: number) => last >= first && last < first + 20;
  const issuers = new Set<string>(Object.values(ISSUERS).map(({ tin }) => tin));
  const ownBlock = `00-009${twoDigits(family.number)}`;
  const texts = leavesOf({ facts: scenario.facts, sources: family.sources })
    .map(([, value]) => value)
    .filter((value) => typeof value === "string");
  const wrong = texts.filter(
    (text) =>
      (/^\d{3}-\d\d-\d{4}$/.test(text) &&
        !(text.startsWith("400-00-") && isOwnSsn(Number(text.slice(-4))))) ||
      (/^\d\d-\d{7}$/.test(text) && !issuers.has(text) && !text.startsWith(ownBlock)) ||
      (/^\(?\d{3}\)?[ -]\d{3}-\d{4}$/.test(text) && !/555-01\d\d$/.test(text)),
  );
  return [...new Set(wrong)].map((text) => `${text} is not one of the made-up numbers`);
}

function issuerProblems({ family }: FamilyScenario): string[] {
  const used = new Map<string, Issuer>(family.sources.map(({ issuer }) => [issuer.id, issuer]));
  const all: Issuer[] = [...Object.values(ISSUERS)];
  for (const issuer of used.values()) {
    if (ISSUERS[issuer.id as IssuerId]?.tin !== issuer.tin) all.push(issuer);
  }
  const twice = (["id", "name", "tin", "phone"] as const).flatMap((part) => {
    const values = all.map((issuer) => issuer[part]);
    return values
      .filter((value, index) => values.indexOf(value) < index)
      .map((value) => `two issuers have the ${part} ${value}`);
  });
  const misspelled = family.sources.flatMap(({ issuer, options }) =>
    Object.values(options.printedAs ?? {})
      .filter((name) => name !== issuer.name && !issuer.spellings.includes(name))
      .map((name) => `"${name}" is not one of the spellings of ${issuer.id} (issuers.ts)`),
  );
  const versions = new Map<string, Set<string>>();
  for (const { issuer } of family.sources) {
    versions.set(issuer.id, (versions.get(issuer.id) ?? new Set()).add(JSON.stringify(issuer)));
  }
  const changed = [...versions]
    .filter(([, texts]) => texts.size > 1)
    .map(([id]) => `the issuer ${id} is not the same in every source: make it once, in a constant`);
  return [...twice, ...changed, ...misspelled];
}

/* A form prints what it has a place for of the two parties. The tests of each layout look at the rest. */
const PARTS_OF_PARTIES = [
  ...["issuer", "accountNumber"],
  ...["recipient.tin", "recipient.street", "recipient.cityStateZip"],
];

/** What is wrong with a drawn page: a value left out, changed or drawn over another. */
export const documentProblems = (
  { value, parties, taxYear, file, layoutName }: FamilyDocument,
  drawn: DrawnValue[],
): string[] =>
  drawnProblems(drawn, value, parties, [
    ...PARTS_OF_PARTIES,
    /* pay() gives it for every layout. */
    ...(layoutName === "stacked" ? [] : ["earnings"]),
  ]).map((problem) => `${taxYear} ${file}: ${problem}`);

/** What is wrong with the recipe: a sentence for each problem, none when it is right. */
export function recipeProblems(scenario: FamilyScenario): string[] {
  const { family } = scenario;
  /* The other rules read the birth dates and the recipients. */
  const people = peopleProblems(family);
  if (people.length > 0) return people;
  const files = familyDocuments(family, "thisYear").map(({ file }) => file);
  const issuers = [...Object.values(ISSUERS), ...family.sources.map(({ issuer }) => issuer)];
  const issuerPhones = issuers.map(({ phone }) => phone);
  const isOwnPhone =
    /^\d{3}-555-01\d\d$/.test(family.phone) && !issuerPhones.includes(family.phone);
  return [
    ...(isOwnPhone ? [] : ["the phone is not 555-01xx, or it is an issuer's"]),
    ...(family.number >= 1 && family.number <= LAST_NUMBER
      ? []
      : [`the number is not 1 to ${LAST_NUMBER}`]),
    ...files
      .filter((file, index) => files.indexOf(file) < index)
      .map((file) => `two sources make ${file}: give one of them an id`),
    ...family.sources
      .filter(({ lastYear, thisYear }) => !lastYear && !thisYear)
      .map(({ id }) => `${id} has no year`),
    ...numberProblems(scenario),
    ...issuerProblems(scenario),
    ...boxProblems(family),
    ...typedProblems(scenario),
  ];
}
