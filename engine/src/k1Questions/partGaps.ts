/*
 * The lines of other forms that cannot be figured because of a K-1 the return
 * does hold: a gift on Schedule A, the net investment income statement on Form
 * 8960, a passive loss on California's FTB 3801. The K-1 itself is routed, so
 * nothing in notHandled says it, and a blank tax would have no reason.
 *
 * A gap is a K-1's when its reason says so (the K-1's name, or the word K-1), or when
 * it leaves another line blank and is on a form that an item of the K-1 reaches
 * (formsOfRoute.ts): the form's own rules write most reasons and know no K-1. The
 * second kind can also be another document's gap on the same form. It is named all the
 * same, since the K-1's amount is in the line that is blank.
 */

import { k1EntityIdOf, makeCaPteElectiveCreditFactKey } from "../facts/index.js";
import type { PassThroughEntity } from "../federal/passThrough/items.js";
import type { Route } from "../federal/passThrough/routes.js";
import { itemsWithRoute } from "../federal/passThrough/routing.js";
import { formOnly540Gap } from "../state/ca/540nr/californiaForms.js";
import type { EvaluatedForm } from "../types.js";
import { FORMS_OF_ROUTE } from "./formsOfRoute.js";

const MENTIONS_A_K1 = /\bK-1\b/;

type OnReturn = ReadonlyArray<PassThroughEntity>;
type Facts = ReadonlyArray<{ key: string }>;
type Forms = ReadonlyMap<string, EvaluatedForm>;

interface Gap {
  formId: string;
  reason: string;
  /* Another line is blank behind it (gapsOnRead.ts). */
  holdsLines: boolean;
}

function gapsOn(forms: Forms): Gap[] {
  const lines = [...forms.values()].flatMap(({ formId, fields }) =>
    fields.map(({ fieldId, result }) => ({ formId, fieldId, result })),
  );
  const roots = new Set(
    lines.map(({ result }) => (result.ok ? undefined : result.behindGap?.fieldId)),
  );
  return lines.flatMap(({ formId, fieldId, result }) =>
    !result.ok && result.unsupported === true && result.assumedNone !== true
      ? [{ formId, reason: result.reason, holdsLines: roots.has(fieldId) }]
      : [],
  );
}

/* The items that California's K-1 can have and the federal one not (passThrough/README.md, "California takes its own amounts"). */
const CALIFORNIA_ALONE = {
  californiaScheduleEAdjustment: "schedule_e_part_ii",
  californiaSection1231Gain: "form_4797_line_2",
  californiaCapitalGain: "schedule_d_line_12",
} as const;

/* The forms that the K-1's items reach, and FTB 3804-CR for the credit its California K-1 passes on. */
function formsReached(entity: PassThroughEntity, facts: Facts): Set<string> {
  const { key, holding } = entity;
  const californiaRoutes = (Object.keys(CALIFORNIA_ALONE) as Array<keyof typeof CALIFORNIA_ALONE>)
    .filter((field) => (holding?.[field] ?? 0) !== 0)
    .map((field): Route => CALIFORNIA_ALONE[field]);
  const routes = (Object.keys(FORMS_OF_ROUTE) as Route[]).filter(
    (route) => itemsWithRoute(entity, route).length > 0 || californiaRoutes.includes(route),
  );
  const credit = makeCaPteElectiveCreditFactKey(k1EntityIdOf(key) ?? key);
  return new Set([
    ...routes.flatMap((route) => FORMS_OF_ROUTE[route]),
    ...(facts.some((fact) => fact.key === credit) ? ["form-3804-cr"] : []),
  ]);
}

/*
 * The reasons about one K-1, each once: the ones that name it, and those that name no
 * K-1 and can be about it. A line of Form 540NR stands for the form that it lacks.
 */
export function k1GapReasons(
  forms: Forms,
  onReturn: OnReturn,
  facts: Facts,
): (entity: PassThroughEntity) => string[] {
  const gaps = gapsOn(forms);
  const namesOne = (reason: string) => onReturn.some(({ name }) => reason.includes(name));
  return (entity) => {
    const reached = formsReached(entity, facts);
    const lacking = new Set([...reached].map(formOnly540Gap));
    const isAbout = ({ formId, reason, holdsLines }: Gap) => {
      if (namesOne(reason)) return reason.includes(entity.name);
      if (MENTIONS_A_K1.test(reason)) return true;
      return holdsLines && (reached.has(formId) || lacking.has(reason));
    };
    const reasons = [...new Set(gaps.filter(isAbout).map(({ reason }) => reason))];
    /* A form that repeats another's gap puts its own name in front. */
    return reasons.filter(
      (reason) => !reasons.some((each) => each !== reason && reason.includes(each)),
    );
  };
}
