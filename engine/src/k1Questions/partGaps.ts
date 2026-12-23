/*
 * The lines of other forms that cannot be figured because of a K-1 the return
 * does hold: a gift on Schedule A, the net investment income statement on Form
 * 8960, a passive loss on California's FTB 3801. The K-1 itself is routed, so
 * nothing in notHandled says it, and a blank tax would have no reason.
 */

import type { PassThroughEntity } from "../federal/passThrough/items.js";
import type { EvaluatedForm } from "../types.js";

const MENTIONS_A_K1 = /\bK-1\b/;

type OnReturn = ReadonlyArray<Pick<PassThroughEntity, "name">>;

const namesOne = (reason: string, onReturn: OnReturn) =>
  onReturn.some(({ name }) => reason.includes(name));

/* The gaps on the return whose reason is about a K-1, each once: a line behind a gap is not one. */
export function k1GapReasons(
  forms: ReadonlyMap<string, EvaluatedForm>,
  onReturn: OnReturn,
): string[] {
  const reasons = [...forms.values()].flatMap(({ fields }) =>
    fields.flatMap(({ result }) =>
      !result.ok && result.unsupported === true && result.assumedNone !== true
        ? [result.reason]
        : [],
    ),
  );
  const about = [...new Set(reasons)].filter(
    (reason) => MENTIONS_A_K1.test(reason) || namesOne(reason, onReturn),
  );
  /* A form that repeats another's gap puts its own name in front. */
  return about.filter((reason) => !about.some((each) => each !== reason && reason.includes(each)));
}

/* The reasons that name this K-1, and those that name none: they can be about any of them. */
export const reasonsAbout = (
  reasons: ReadonlyArray<string>,
  { name }: PassThroughEntity,
  onReturn: OnReturn,
): string[] => reasons.filter((reason) => reason.includes(name) || !namesOne(reason, onReturn));
