/*
 * The answers that a K-1 leaves out of date. An amended K-1 comes with other
 * California amounts, and a total over all K-1s was given for the ones that were
 * there. Such an answer says what it counts of a K-1 (rule.ts CountedAnswer): when
 * that is not what it was, for a K-1 that is new, changed or off the return, the
 * answer is taken back and its question comes again. Any other answer stays.
 */

import {
  caScheduleCaAdditionKey,
  isOtherStateTaxFactKey,
  type OtherStateTaxFactValue,
} from "../facts/index.js";
import { passThroughEntitiesOnReturn } from "../federal/passThrough/items.js";
import {
  CALIFORNIA_AMT_RULES,
  CALIFORNIA_K1_ANSWERS,
  CALIFORNIA_SALE_BASIS_RULE,
} from "./californiaRules.js";
import { businessIncome, RETURN_RULES } from "./returnRules.js";
import { itemsOfType, type CountedAnswer, type HeldK1 } from "./rule.js";

/*
 * California's part of the tax-exempt interest on every other form (Schedule CA
 * line 2 column C). A K-1's own part is an answer of its holding, but this one can
 * have counted it too.
 */
const TAX_EXEMPT_INTEREST: CountedAnswer = {
  keys: () => [caScheduleCaAdditionKey("2b")],
  counts: itemsOfType("tax_exempt_interest"),
};

/*
 * One fact for each other state, over every K-1 with income there. What a K-1 can
 * have changed in it goes; with the state alone, Schedule S waits for the amounts.
 */
const OTHER_STATE_AMOUNTS = [
  "items",
  "taxPaid",
  "otherStateAdjustedGrossIncome",
] as const satisfies ReadonlyArray<keyof OtherStateTaxFactValue>;
const OTHER_STATE_TAX: CountedAnswer = {
  keys: (_k1, recorded) => recorded.filter(isOtherStateTaxFactKey),
  fields: OTHER_STATE_AMOUNTS,
  counts: businessIncome,
};

const ANSWERS: ReadonlyArray<CountedAnswer> = [
  ...CALIFORNIA_K1_ANSWERS,
  TAX_EXEMPT_INTEREST,
  OTHER_STATE_TAX,
  ...[...RETURN_RULES, CALIFORNIA_SALE_BASIS_RULE, ...CALIFORNIA_AMT_RULES].flatMap(
    ({ counted }) => counted ?? [],
  ),
];

/* The current facts of a return, one for each key; a null is none. */
type Facts = Parameters<typeof passThroughEntitiesOnReturn>[0];

export interface TakenBackK1Answer {
  category: string;
  key: string;
  /* Null, or the fact without the fields that are out of date. */
  value: unknown;
  /* What is taken back: the key, or each of its fields as `<key>.<field>`. */
  answers: string[];
}

/* By holding: a K-1 that was read as the wrong form keeps it under the right one. */
const k1sIn = (facts: Facts, joint: boolean): Map<string, HeldK1> =>
  new Map(
    passThroughEntitiesOnReturn(
      facts.filter(({ value }) => value !== null),
      joint,
    ).entities.map((entity) => [entity.holdingKey, { entity, holding: entity.holding ?? {} }]),
  );

/* The facts that take back what `after` holds and a change from `before` made out of date. */
export function outdatedK1Answers(
  before: Facts,
  after: Facts,
  { joint }: { joint: boolean },
): TakenBackK1Answer[] {
  const [was, is] = [k1sIn(before, joint), k1sIn(after, joint)];
  const recorded = after.map(({ key }) => key);
  /* By fact key: the fields that are out of date, or all of it. */
  const outdated = new Map<string, Set<string> | "all">();
  for (const key of new Set([...was.keys(), ...is.keys()])) {
    for (const answer of ANSWERS) {
      const [old, now] = [was.get(key), is.get(key)];
      const counted = (k1: HeldK1 | undefined) => JSON.stringify(k1 ? answer.counts(k1) : []);
      if (counted(old) === counted(now)) continue;
      for (const factKey of answer.keys((now ?? old)!, recorded)) {
        const fields = outdated.get(factKey) ?? new Set();
        if (answer.fields === undefined || fields === "all") outdated.set(factKey, "all");
        else outdated.set(factKey, new Set([...fields, ...answer.fields]));
      }
    }
  }
  return after.flatMap((fact) => withoutOutdated(fact, outdated.get(fact.key)) ?? []);
}

function withoutOutdated(
  { category, key, value }: Facts[number],
  outdated: Set<string> | "all" | undefined,
): TakenBackK1Answer | undefined {
  if (outdated === undefined || value === null) return undefined;
  if (outdated === "all") return { category, key, value: null, answers: [key] };
  const [gone, kept] = [true, false].map((isOutdated) =>
    Object.entries(value as object).filter(
      ([field, answer]) => answer !== undefined && outdated.has(field) === isOutdated,
    ),
  );
  if (gone.length === 0) return undefined;
  const answers = gone.map(([field]) => `${key}.${field}`);
  return { category, key, value: Object.fromEntries(kept), answers };
}
