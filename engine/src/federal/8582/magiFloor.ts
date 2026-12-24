/*
 * The least that Form 8582 line 6, modified AGI, can be on this return, from
 * the facts. The K-1s' passive limit (passThrough/passive.ts) runs before any
 * line is figured and cannot read line 6; it needs only to know that line 6 is
 * at or above line 5, where "there is no special allowance"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b17).
 *
 * The bound: the W-2 wages less every loss, deduction and adjustment on file.
 * Every other kind of income only adds, and is left out. A passive activity's
 * loss is not in line 6 (irs-8582-inst-2025::sec::line-6::b01), so it takes
 * nothing off, unless an entire disposition releases it (::b02).
 */

import {
  RENTAL_KEYS,
  readBusinessPropertySaleFacts,
  rentalsOnReturn,
  type RentalFactValue,
} from "../../facts/index.js";
import { sum } from "../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../resolverInputs.js";
import { w2WagesForLine1a } from "../1040/wageLines.js";
import { saleAmounts } from "../4797/saleAmount.js";
import type { OtherBusinessLosses } from "../passThrough/excessBusinessLoss.js";
import { atRiskCarriedItemsOf, type PassThroughEntity } from "../passThrough/items.js";
import { isLossOrDeduction } from "../passThrough/itemTypes.js";
import { isPassiveItem } from "../passThrough/passiveGroups.js";
import { booleanFact, isPassiveActivity, spousePropertiesOnReturn } from "../rentals/passive.js";
import { earlyWithdrawalPenalty } from "../schedule-1/adjustments.js";
import { netIncomeOrLoss } from "../schedule-e/lines.js";

type Fact = ResolverInputs["facts"][number];

/* The most a net capital loss takes off (Schedule D line 21), counted on every return. */
const CAPITAL_LOSS = 3_000;

/* Line 6 adds about 40 lines, each rounded to the dollar: at most 50 cents apart from the cents here. */
const LINE_ROUNDING = 20;

/*
 * The start of the key of each fact whose amounts take nothing off line 6:
 * documents of income, payments, itemized deductions and other years' amounts;
 * a sale, whose loss CAPITAL_LOSS counts; and the K-1s, rentals, businesses,
 * farms and sales of business property, whose losses are counted on their own below.
 */
const TAKES_NOTHING_OFF = [
  "account.",
  "amt.",
  "at_risk.",
  "business.",
  "business_property_sale.",
  "ca_",
  "capital_gains.",
  "charitable.",
  "employer.",
  "estimated_tax.",
  "farm.",
  "foreign_assets.",
  "foreign_tax.",
  "foreign_tax_credit.",
  "identity.",
  "k1.",
  "medical.",
  "mortgage.",
  "payer.",
  "prior_year.",
  "real_estate_sale.",
  "rental.",
  "state_local_tax.",
  "stock_basis.",
];

const takesNothingOff = (fact: Fact) =>
  TAKES_NOTHING_OFF.some((start) => fact.key.startsWith(start));

/*
 * A fact that can move wages off the return by an amount it does not state (the
 * foreign earned income exclusion, a territory, a treaty, community property),
 * or that states a loss in a foreign currency: no bound.
 */
const givesNoBound = (fact: Fact) =>
  !takesNothingOff(fact) &&
  (fact.category === "foreign" || fact.key.startsWith("community_property."));

/* Every number in a fact's value, added up without its sign: the most it can take off. */
function amountsIn(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.abs(value) : 0;
  if (typeof value !== "object" || value === null) return 0;
  return sum(...Object.values(value).map(amountsIn));
}

/* A K-1's losses and deductions in line 6: all of an interest that ended, else those of no passive activity. */
function k1Losses(entity: PassThroughEntity): number {
  const { holding } = entity;
  const ended = holding?.disposedOfEntirely === true;
  const losses = [
    ...entity.items,
    ...entity.priorYearItems,
    ...atRiskCarriedItemsOf(entity.key, holding, entity.form),
  ].filter(
    (item) => isLossOrDeduction(item.type, item.amount) && (ended || !isPassiveItem(entity, item)),
  );
  return sum(
    ...losses.map((item) => Math.abs(item.amount ?? 0)),
    ended ? holding?.carriedLosses?.passive : 0,
  );
}

/* A property's loss in line 6 with its carried loss: 0 for a passive one still held. */
function propertyLoss(value: RentalFactValue, professional: boolean | undefined): number {
  const passive = isPassiveActivity(value, professional) === true;
  if (passive && value.disposedOfEntirely !== true) return 0;
  return sum(Math.max(0, -(netIncomeOrLoss(value) ?? 0)), value.priorYearUnallowedLoss);
}

/* The losses on Form 4797's sales, which are ordinary when line 7 is a loss; undefined while a sale's amount is not known. */
function saleLosses(facts: ResolverInputs["facts"]): number | undefined {
  if (readBusinessPropertySaleFacts(facts).malformedKeys.length > 0) return undefined;
  const losses = [...saleAmounts(facts).values()].map((sale) =>
    "gap" in sale ? undefined : Math.max(0, -sale.gainOrLoss),
  );
  return losses.includes(undefined) ? undefined : sum(...losses);
}

/*
 * The bound; undefined when the facts give none. The K-1s and the losses of the
 * businesses and farms are the ones the K-1s' resolver has already read
 * (passThrough/receipts.ts).
 */
export function magiFloor(
  inputs: ResolverInputs,
  entities: ReadonlyArray<PassThroughEntity>,
  businessLosses: OtherBusinessLosses,
): number | undefined {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  const professional = booleanFact(inputs.factByKey.get(RENTAL_KEYS.realEstateProfessional));
  const { properties, malformedKeys } = rentalsOnReturn(inputs.facts, joint);
  // unknownKeys names each business, farm and property whose net is not known yet.
  const unknown = malformedKeys.length + businessLosses.unknownKeys.length > 0;
  const sales = saleLosses(inputs.facts);
  if (unknown || sales === undefined || inputs.facts.some(givesNoBound)) return undefined;
  const stated = inputs.facts.filter((fact) => !takesNothingOff(fact));
  const takenOff = sum(
    CAPITAL_LOSS,
    LINE_ROUNDING,
    sales,
    earlyWithdrawalPenalty(inputs),
    businessLosses.scheduleCLosses,
    businessLosses.farmLosses,
    ...properties.map(({ value }) => propertyLoss(value, professional)),
    ...entities.map(k1Losses),
    ...stated.map((fact) => amountsIn(fact.value)),
  );
  return sum(w2WagesForLine1a(inputs)) - takenOff;
}
