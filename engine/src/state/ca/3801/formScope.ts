/*
 * What FTB 3801 holds for this return, figured from the facts: the Schedule E
 * properties in California amounts (californiaRentals.ts) with the gains on
 * their sold property (rentalSales.ts), the K-1s in California amounts
 * (californiaK1s.ts), the passive activities the engine cannot put on the form,
 * and the facts that make the form file. The bindings read the figures from the
 * filing info.
 */

import {
  businessesOnReturn,
  caPassiveCarryoverOf,
  makeCaPassiveCarryoverKey,
  rentalsOnReturn,
  SPOUSE_KEYS,
} from "../../../facts/index.js";
import type { FarmRentalSummary } from "../../../federal/4835/filingInfo.js";
import { isGap } from "../../../federal/4835/lines.js";
import { resolve4835Info } from "../../../federal/4835/resolveInfo.js";
import { buildingDeductionsByActivity } from "../../../federal/7205/figures.js";
import { overallOf } from "../../../federal/8582/activities.js";
import { passThroughEntitiesOnReturn } from "../../../federal/passThrough/items.js";
import { hasSaleLoss, PART_SOLD_AT_A_LOSS_GAP } from "../../../federal/passThrough/passive.js";
import { limitContextOf } from "../../../federal/passThrough/receipts.js";
import { lateOwnersOf } from "../../../federal/rentals/lateOwner.js";
import { booleanFact, spousePropertiesOnReturn } from "../../../federal/rentals/passive.js";
import { rentalColumnsOf } from "../../../federal/schedule-e/columns.js";
import { sum } from "../../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../../resolverInputs.js";
import {
  californiaK1s,
  type CaK1Activity,
  type CaliforniaK1s,
  type K1sWithoutForm,
} from "./californiaK1s.js";
import {
  californiaProperty,
  type CaScheduleEActivity,
  type PropertyOutcome,
} from "./californiaRentals.js";
import { californiaRentalGains } from "./rentalSales.js";

/* What the bindings read. */
export interface Form3801Figures {
  /* Why the engine cannot fill the form: every field but the header shows it. */
  gap?: string;
  /* Every Schedule E Part I property, in column order; undefined while an answer is missing. */
  activities?: CaScheduleEActivity[];
  /* Every K-1 activity on Schedule E, set with activities. */
  k1Activities?: CaK1Activity[];
  /* A K-1 that is not passive has a gap: only the Schedule E adjustment worksheet needs it. */
  scheduleEWorksheetGap?: string;
  /* For Schedule CA line 5 while the form does not file. */
  k1sWithoutForm?: K1sWithoutForm;
}

export interface Form3801Scope {
  figures: Form3801Figures;
  /* The facts and decisions that file the form. */
  triggeredBy: string[];
  /* The answers the form waits on. */
  waitingKeys: string[];
  /* Those that could file the form. */
  openKeys: string[];
  /* The Schedule E properties whose need for the form is not known yet. */
  undecidedPropertyKeys: string[];
}

export const MUST_FILE_540NR_KEY = "decisions.scope.must_file_540nr";
export const MUST_FILE_4835_KEY = "decisions.scope.must_file_4835";
export const MUST_FILE_SCHEDULE_F_KEY = "decisions.scope.must_file_schedule_f";

export const NONRESIDENT_GAP =
  "Nonresidents and part-year residents complete FTB 3801 twice, once for all sources and once for California sources (ca-3801-inst-2025::sec::nonresident-and-part-year-resident-instructions::b01); the engine does not model it.";
export const PASSIVE_BUSINESS_GAP =
  "A Schedule C business the owner did not materially participate in is a passive activity; its net income or loss before the PAL rules is not modeled, so FTB 3801 cannot list it.";
export const FARM_GAP =
  "A farm (Schedule F) or a farm rental (Form 4835) is on the return; FTB 3801 does not take a farm or farm rental activity yet, so it cannot place it.";
export const OVERFLOW_GAP =
  "More than three Schedule E properties: a second Schedule E is not modeled, so FTB 3801 cannot list them.";
const K1_WITHOUT_3801_GAP =
  "A Schedule K-1 of a business that you do not work in, or of a rental, has a California amount of its own, and the return has a passive loss: Schedule CA line 5 takes it from FTB 3801, and FTB 3801 is not filed (decisions.scope.must_file_3801 is false).";
/*
 * The return's K-1s (californiaK1s.ts). A nonresident's form is a gap whatever a
 * K-1 has, so nothing is asked for it.
 */
function k1Scope(inputs: ResolverInputs, joint: boolean, rentalLoss: boolean): CaliforniaK1s {
  const entities = passThroughEntitiesOnReturn(inputs.facts, joint).entities;
  const k1s = californiaK1s(inputs.facts, entities, limitContextOf(inputs), rentalLoss);
  if (inputs.decisionByKey.get(MUST_FILE_540NR_KEY) !== true) return k1s;
  const withoutForm = { ...k1s.withoutForm, waitingKeys: [] };
  return { ...k1s, waitingKeys: [], openKeys: [], withoutForm };
}

/* Form 4835 files: by its decision (MUST_FILE_4835_KEY) or by a farm rental fact. */
const farmRentalFiles = (inputs: ResolverInputs) =>
  resolve4835Info(inputs).mustFile?.["form-4835"]?.value === true;

/*
 * The farm rental's part of who files (ca-3801-inst-2025::sec::b-who-must-file::b01:
 * "losses (including prior year unallowed losses) from passive activities").
 * Each farm's Schedule E line 40 part decides: a loss, or a gap that hides it
 * (a prior-year unallowed loss is one), files the form with that farm's fact;
 * net income does not. A gap over the whole Form 4835 (the decision with no
 * fact) files it with what files Form 4835. While a farm's part waits, FTB 3801
 * waits on Form 4835's answers.
 */
function farmRentalScope(inputs: ResolverInputs): { triggers: string[]; waitingKeys: string[] } {
  const info = resolve4835Info(inputs);
  const derivation = info.mustFile?.["form-4835"]?.derivation;
  if (!farmRentalFiles(inputs) || !derivation) return { triggers: [], waitingKeys: [] };
  if (!info.farmRentals) {
    return {
      triggers: [...derivation.triggeredByDecisionKeys, ...derivation.triggeredByFactKeys],
      waitingKeys: [],
    };
  }
  const lossOrGap = (net: FarmRentalSummary["net"]) => net !== undefined && (isGap(net) || net < 0);
  /*
   * A real estate professional's farm rental is passive for California too:
   * "Section 469(c)(7) of the Internal Revenue Code ... shall not apply"
   * (ca-rtc-2025::sec::s17561::a; ca-3801-inst-2025::sec::material-participation-in-real-property-business-irc-section-469-c-7::b01),
   * so the federal nonpassive mark does not keep it off (schedule-ca-F23).
   */
  const triggers = info.farmRentals
    .filter((farm) => lossOrGap(farm.net))
    .map((farm) => farm.factKey);
  const waits = info.farmRentals.some((farm) => farm.net === undefined);
  return { triggers, waitingKeys: waits ? [...(info.missingInputs?.["form-4835"] ?? [])] : [] };
}

/* The first gap that covers the whole form, or undefined. */
function formGapOf(inputs: ResolverInputs, k1Gap: string | undefined, passiveBusiness: boolean) {
  const decided = (key: string) => inputs.decisionByKey.get(key) === true;
  if (decided(MUST_FILE_540NR_KEY)) return NONRESIDENT_GAP;
  if (k1Gap !== undefined) return k1Gap;
  if (passiveBusiness) return PASSIVE_BUSINESS_GAP;
  return farmRentalFiles(inputs) || decided(MUST_FILE_SCHEDULE_F_KEY) ? FARM_GAP : undefined;
}

/* The properties' outcomes: the activities when all are ready, a gap, or the keys they wait on. */
function propertiesOf(outcomes: PropertyOutcome[]) {
  const gap = outcomes.find((outcome) => outcome.kind === "gap");
  const waitingKeys = outcomes.flatMap((outcome) => (outcome.kind === "waits" ? outcome.keys : []));
  const activities = outcomes.flatMap((outcome) =>
    outcome.kind === "ready" ? [outcome.activity] : [],
  );
  return {
    gap: gap?.kind === "gap" ? gap.reason : undefined,
    waitingKeys,
    activities: waitingKeys.length === 0 ? activities : undefined,
  };
}

/*
 * A part of an S corporation's stock sold at a loss is in its activity, and the part of
 * the loss that the form holds back would come off Schedule D (540). It holds back none
 * when line 3 is income, "all of your losses are allowed"
 * (ca-3801-inst-2025::sec::part-i::b01), or when the activity's own income covers it.
 */
function partSoldGap(properties: CaScheduleEActivity[], k1s: CaK1Activity[]): string | undefined {
  const netOf = (activities: ReadonlyArray<Pick<CaK1Activity, "rows">>) =>
    sum(...activities.flatMap(({ rows }) => rows.map(overallOf)));
  if (netOf([...properties, ...k1s]) >= 0) return undefined;
  const sold = k1s.find((activity) => hasSaleLoss(activity) && netOf([activity]) < 0);
  return sold && `${sold.worksheetName} on FTB 3801: ${PART_SOLD_AT_A_LOSS_GAP}`;
}

export function form3801Scope(inputs: ResolverInputs): Form3801Scope {
  const status = filingStatusOf(inputs);
  const joint = spousePropertiesOnReturn(status);
  const columns = rentalColumnsOf(inputs);
  const rentals = rentalsOnReturn(inputs.facts, joint);
  const { malformedKeys } = rentals;
  // A rental's Form 7205 deduction (a gap on it already makes its line 21 a gap).
  const buildings = buildingDeductionsByActivity(inputs.facts, joint);
  const rentalGains = californiaRentalGains(inputs.facts);
  const lateOwners = lateOwnersOf(inputs.facts, rentals.properties);
  const outcomes = (columns.properties ?? []).map((property) =>
    californiaProperty(property, {
      filingStatus: status,
      livedApartFromSpouseAllYear: booleanFact(inputs.factByKey.get(SPOUSE_KEYS.livedApartAllYear)),
      statedCarryover: (factKey) => caPassiveCarryoverOf(inputs.facts, factKey),
      carryoverKey: makeCaPassiveCarryoverKey,
      buildingDeduction: (factKey) => buildings.get(factKey)?.deduction ?? 0,
      form4797Activities: rentalGains,
      lateOwners,
    }),
  );
  const rentalLoss = outcomes.some((outcome) => outcome.producesLoss === true);
  const k1 = k1Scope(inputs, joint, rentalLoss);
  const passiveBusinesses = businessesOnReturn(inputs.facts, joint).businesses.filter(
    (business) => business.value.materiallyParticipated === false,
  );
  const properties = propertiesOf(outcomes);
  const gap =
    formGapOf(inputs, k1.gap, passiveBusinesses.length > 0) ??
    (columns.overflow ? OVERFLOW_GAP : properties.gap) ??
    partSoldGap(properties.activities ?? [], k1.activities);
  const farmRental = farmRentalScope(inputs);
  const others = [...malformedKeys, ...properties.waitingKeys, ...farmRental.waitingKeys];
  const waitingKeys = [...others, ...k1.waitingKeys];
  const ready = gap === undefined && waitingKeys.length === 0;
  const triggeredBy = [
    ...outcomes.flatMap((outcome, index) =>
      outcome.producesLoss ? [columns.properties?.[index]?.factKey ?? ""] : [],
    ),
    ...k1.triggers,
    ...passiveBusinesses.map((business) => business.key),
    ...farmRental.triggers,
  ];
  const { withoutForm } = k1;
  const needsForm = triggeredBy.length > 0 && withoutForm.passiveDiffers;
  return {
    figures: {
      gap,
      activities: ready ? properties.activities : undefined,
      k1Activities: ready ? k1.activities : undefined,
      scheduleEWorksheetGap: k1.worksheetGap,
      k1sWithoutForm: {
        ...withoutForm,
        gap: withoutForm.gap ?? (needsForm ? K1_WITHOUT_3801_GAP : undefined),
      },
    },
    triggeredBy,
    waitingKeys: [...new Set(waitingKeys)],
    // A nonpassive K-1 that waits holds the worksheet, and cannot file the form.
    openKeys: [...new Set([...others, ...k1.openKeys])],
    undecidedPropertyKeys: outcomes.flatMap((outcome, index) =>
      outcome.producesLoss === undefined ? [columns.properties?.[index]?.factKey ?? ""] : [],
    ),
  };
}
