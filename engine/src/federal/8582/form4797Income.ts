/*
 * The passive activities' part of what Form 4797 sends to Schedule D line 11 and
 * Schedule 1 line 4. Form 8582 line 6 leaves it out: "Passive activity income or
 * loss included on Form 8582" (irs-pub-925-2025::sec::rental-activities::b10).
 * Line 7 nets every section 1231 gain and loss, so the part is not a sum of
 * rows: it is the form's amounts less the same amounts figured without the
 * passive properties, as magi.ts figures Form 1040 line 7a again without the
 * sale of a passive K-1 interest.
 */

import { sum } from "../../money.js";
import { form4797Lines, type Form4797Inputs } from "../4797/lines.js";
import type { RentalProperty } from "../schedule-e/filingInfo.js";
import { line21OfProperty } from "../schedule-e/lines.js";
import { form4797AmountsOf, rentalDispositionState, type ActivitiesInfo } from "./activities.js";
import type { FieldReader } from "./allocation.js";

export interface PassiveForm4797Income {
  /* In Schedule D line 11. */
  capital: number;
  /* In Schedule 1 line 4. */
  ordinary: number;
}

type Info = Pick<ActivitiesInfo, "rentalProperties" | "passiveK1Activities" | "form4797Activities">;

type Form4797Activities = NonNullable<Info["form4797Activities"]>;

const NONE: PassiveForm4797Income = { capital: 0, ordinary: 0 };

/*
 * Whether line 6 leaves a passive rental's Form 4797 amounts out. A rental sold
 * whole at an overall loss is not on Form 8582, and line 6 takes "into account
 * the overall loss from the disposition"
 * (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b02):
 * its amounts stay in. "gap" for a self-rental, whose net income is not passive
 * (line-6::b02): the engine does not say whether a gain on it follows.
 */
function rentalIsOut(
  read: FieldReader,
  info: Info,
  property: RentalProperty,
): boolean | "gap" | undefined {
  if (property.value.propertyType === "self_rental") return "gap";
  const state = rentalDispositionState(property, info, line21OfProperty(read, property));
  return state === "waits" ? undefined : state !== "overall_loss";
}

/* The inputs without these activities: their properties, and their part of Form 8824's amounts. */
function without(
  { inputs, activities, exchanges }: NonNullable<Form4797Activities["figuredFrom"]>,
  keys: ReadonlySet<string>,
): Form4797Inputs {
  const { line5, line16 } = inputs.likeKindExchanges ?? {};
  const out = exchanges.filter((each) => keys.has(each.activity));
  const less = (line: number | undefined, amounts: number[]) =>
    line === undefined ? undefined : line - sum(...amounts);
  return {
    ...inputs,
    properties: inputs.properties.filter((_, index) => !keys.has(activities[index] ?? "")),
    likeKindExchanges: {
      line5: less(
        line5,
        out.map((each) => each.section1231),
      ),
      line16: less(
        line16,
        out.map((each) => each.ordinary),
      ),
    },
  };
}

/*
 * The part; undefined while an answer waits. "gap" when it cannot be told: Form
 * 4797's lines are a gap or read Form 8582's allowed loss, which reads line 6
 * (4797/passiveLimit.ts), or without a passive loss line 7 is a gain that
 * Schedule D does not have, with a line 8 answer that nobody is asked for.
 */
export function passiveForm4797Income(
  read: FieldReader,
  info: Info,
): PassiveForm4797Income | "gap" | undefined {
  const hasAmounts = (key: string) => form4797AmountsOf(info, key).length > 0;
  const rentals = (info.rentalProperties ?? []).filter(
    (property) => property.passive === true && hasAmounts(property.factKey),
  );
  const k1s = (info.passiveK1Activities?.rows ?? []).filter((row) => hasAmounts(row.factKey));
  if (rentals.length + k1s.length === 0) return NONE;
  const figuredFrom = info.form4797Activities?.figuredFrom;
  const areOut = rentals.map((property) => rentalIsOut(read, info, property));
  if (figuredFrom === undefined || areOut.includes("gap")) return "gap";
  if (areOut.includes(undefined)) return undefined;
  const keys = new Set([
    ...rentals.filter((_, index) => areOut[index] === true).map((each) => each.factKey),
    ...k1s.map((row) => row.factKey),
  ]);
  const whole = form4797Lines(figuredFrom.inputs);
  if (whole.waitsForLine8) return undefined;
  const rest = form4797Lines(without(figuredFrom, keys));
  const capital = sum(whole.scheduleDGain) - sum(rest.scheduleDGain);
  if (rest.waitsForLine8 || capital < 0) return "gap";
  return { capital, ordinary: sum(whole.line18b) - sum(rest.line18b) };
}
