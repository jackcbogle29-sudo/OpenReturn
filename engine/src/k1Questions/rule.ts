/*
 * One question about a Schedule K-1, and the rule that says when it is asked.
 * The engine waits by fact key (`k1.holding.<id>`), and one fact holds many
 * answers, so a key alone does not say what to ask. Each rule names the answer.
 */

import type {
  K1HoldingFactValue,
  K1Section163jAnswers,
  StockBasisAdjustments,
} from "../facts/index.js";
import { makeAtRiskFactKey, makeStockBasisFactKey } from "../facts/index.js";
import { activityTypeOf } from "../federal/passThrough/activityType.js";
import type {
  passThroughEntitiesOnReturn,
  PassThroughEntity,
  PassThroughItem,
} from "../federal/passThrough/items.js";
import type { ItemType } from "../federal/passThrough/itemTypes.js";
import type { LimitContext } from "../federal/passThrough/limits.js";
import { routeOf, type Route } from "../federal/passThrough/routes.js";
import { roundToPlaces, sum } from "../money.js";

/*
 * What an answer fills in its fact:
 * - a field of the holding (k1Holding.ts), or a part of one;
 * - `stockBasis` and `atRisk`: the K-1's Form 7203 answers and amounts at risk,
 *   each a fact of its own (stockBasisAnswers.ts, atRisk.ts);
 * - what the paper says (scheduleK1.ts): `boxes.amount`, `boxes.kind` and the
 *   K-1's statements;
 * - `whole_fact`: the fact is the answer.
 */
export type K1AnswerField =
  | keyof K1HoldingFactValue
  | "carriedLosses.passiveByItem"
  | `section163j.${keyof K1Section163jAnswers}`
  | "stockBasis.loans"
  | "stockBasis.stockAcquiredDescription"
  | `stockBasis.adjustments.${keyof StockBasisAdjustments}`
  | "atRisk.simplified"
  | "boxes.amount"
  | "boxes.kind"
  | "section199A"
  | "scheduleK3"
  | "liabilities"
  | "foreignIncome"
  | "whole_fact";

/* A question in words a taxpayer can answer from the paper or from what they know. */
export interface K1Question {
  /* The fact that takes the answer. */
  factKey: string;
  fields: K1AnswerField[];
  question: string;
  /* The recorded sales it is about, by fact key: the answer names them. */
  saleKeys?: string[];
}

/* One K-1 on the return, as the rules see it. */
export interface K1Case {
  entity: PassThroughEntity;
  /* The owner's answers so far; empty when none are recorded. */
  holding: K1HoldingFactValue;
  joint: boolean;
  /* A California return files. */
  california: boolean;
  /* This form is on the return. */
  files: (formId: string) => boolean;
  /* What the loss limits read of the rest of the return (limits.ts). */
  limits: LimitContext;
  /* The capital gain that Form 461 counts as a business's. */
  businessCapitalGain: number | undefined;
  k1MayOweNiit?: boolean;
  /* The return waits for this fact. */
  waits: (factKey: string) => boolean;
  /* The recorded value of a fact outside the K-1 and its holding. */
  valueOf: (factKey: string) => unknown;
  /* One of these forms waits for this fact. */
  formWaits: (formIds: ReadonlyArray<string>, factKey: string) => boolean;
  /* Every K-1 on the return, for a question about several. */
  onReturn: ReadonlyArray<HeldK1>;
}

/* The current facts of a return, one for each key. */
export type K1Facts = Parameters<typeof passThroughEntitiesOnReturn>[0];

/* What a K-1 and its owner's answers say, whatever else is on the return. */
export type HeldK1 = Pick<K1Case, "entity" | "holding"> & {
  /* A separate fact used with the holding when checking the basis of a sale. */
  californiaPassiveLoss?: number;
};

/*
 * An answer about amounts of the K-1s: one K-1's (California's amount of its
 * interest), or a total over all of them (Form 592-B). It is out of date once
 * a K-1 has other amounts for it than when it was given (outdated.ts).
 */
export interface CountedAnswer {
  /* The facts that hold it, of those on the return when the K-1's id does not name them. */
  keys: (k1: HeldK1, facts: K1Facts) => string[];
  /* The fields of the fact that are the answer; the whole fact when absent. */
  fields?: ReadonlyArray<string>;
  /* What it counts of a K-1, in one order; empty: nothing, so that K-1 cannot reach it. */
  counts: Counts;
}
export type Counts = (k1: HeldK1) => ReadonlyArray<unknown>;

export interface QuestionRule {
  fields: K1AnswerField[];
  /* The fact that takes the answer. */
  factKey: (k1: K1Case) => string;
  /* The fact the return waits for, when it is not the one that takes the answer. */
  waitsFor?: (k1: K1Case) => string;
  /* The answer is missing, and this K-1 needs it. */
  open: (k1: K1Case) => boolean;
  /*
   * Asked while the answer is missing, whether or not the return waits for it:
   * - the engine reads a missing answer as "no" or "none", and a yes changes the
   *   numbers;
   * - the return waits for it only later, and the K-1 is in the user's hand now.
   */
  always?: true;
  /* Asked also while the engine cannot take the K-1: the answer may be what is in the way, or another form waits for it. */
  whenStopped?: true;
  /* Set when the answer is about amounts of the K-1s. */
  counted?: CountedAnswer;
  /* Set when the answer names recorded sales (K1Question). */
  saleKeys?: (k1: K1Case) => string[];
  text: string | ((k1: K1Case) => string);
}

export const holdingKeyOf = (k1: HeldK1) => k1.entity.holdingKey;
export const k1KeyOf = (k1: K1Case) => k1.entity.key;
export const stockBasisKeyOf = (k1: K1Case) => makeStockBasisFactKey(k1.entity.key);
export const atRiskKeyOf = (k1: K1Case) => makeAtRiskFactKey(k1.entity.key);

/* A rule for one or more fields of the holding. */
export const ofHolding = (
  fields: K1AnswerField[],
  open: QuestionRule["open"],
  text: QuestionRule["text"],
  more: Pick<QuestionRule, "always" | "whenStopped" | "counted" | "saleKeys"> = {},
): QuestionRule => ({ fields, factKey: holdingKeyOf, open, text, ...more });

/* A rule for what the K-1 or its statements print. */
export const ofPaper = (
  fields: K1AnswerField[],
  open: QuestionRule["open"],
  text: QuestionRule["text"],
  more: Pick<QuestionRule, "waitsFor" | "always"> = {},
): QuestionRule => ({ fields, factKey: k1KeyOf, open, text, ...more });

/* An item of one of these types; an amount of 0 is no item (itemsOf), a STMT is one. */
export const has = (k1: HeldK1, ...types: ReadonlyArray<ItemType>) =>
  k1.entity.items.some((item) => types.includes(item.type));

/*
 * An answer counts a type of income once even when the statement splits it
 * over several rows. Keep unread amounts apart from any known total.
 */
export function amountsOf(items: ReadonlyArray<PassThroughItem>): string[] {
  const totals = new Map<string, number>();
  const unread = [];
  for (const { type, detail = "", amount } of items) {
    const key = `${type} ${detail}`;
    if (amount === undefined) unread.push(`${key} STMT`);
    else totals.set(key, sum(totals.get(key), amount));
  }
  return [
    ...unread,
    ...Array.from(totals, ([key, amount]) => `${key} ${roundToPlaces(amount, 2)}`),
  ].sort();
}

/* This year's amounts of these types, or on these routes. */
export const itemsOfType =
  (...types: ReadonlyArray<ItemType>): Counts =>
  ({ entity }) =>
    amountsOf(entity.items.filter(({ type }) => types.includes(type)));
export const itemsOnRoute =
  (...routes: ReadonlyArray<Route>): Counts =>
  ({ entity }) =>
    amountsOf(
      entity.items.filter((item) => {
        const route = routeOf(entity.form, item.type);
        return route !== undefined && routes.includes(route);
      }),
    );

/* An item of one of these activities, a section 1231 gain or loss included (activityType.ts). */
export const hasActivity = (k1: K1Case, ...types: ReadonlyArray<ItemType>) =>
  k1.entity.items.some((item) => {
    const type = activityTypeOf(item);
    return type !== undefined && types.includes(type);
  });

export const isTrust = (k1: HeldK1) => k1.entity.form === "1041";
export const isShareholder = (k1: HeldK1) => k1.entity.form === "1120-S";
export const isPartner = (k1: K1Case) => k1.entity.form === "1065" || k1.entity.form === "8865";

/* "the partnership", "the corporation", "the trust or estate". */
export const entityWord = (k1: K1Case) =>
  isPartner(k1) ? "the partnership" : isShareholder(k1) ? "the corporation" : "the trust or estate";

/* "box 11 code ZZ", for the paper in the user's hand. */
export const placeOf = ({ box, code }: { box: string; code?: string }) =>
  code === undefined ? `box ${box}` : `box ${box} code ${code}`;

/* "a", "a and b", "a, b and c". */
export function listed(parts: ReadonlyArray<string>): string {
  const all = [...new Set(parts)];
  return all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
}
