/*
 * Form 8582 Parts IV and V for the return's Schedule E properties, from the
 * facts: the rows the K-1 passive limit (passThrough/passive.ts) adds its own
 * rows to. The form builds the same rows from Schedule E line 21
 * (activities.ts); line21Amount is that line's rule, so the two agree.
 */

import {
  makeRentalFactKey,
  readBusinessPropertySaleFacts,
  readLikeKindExchangeFacts,
  SPOUSE_KEYS,
} from "../../facts/index.js";
import { sum } from "../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../resolverInputs.js";
import type { Form4797Activities } from "../4797/activities.js";
import { saleAmounts } from "../4797/saleAmount.js";
import { basisIncreasesBySale } from "../8582-cr/basisIncrease.js";
import { lateOwnersOnForm8582 } from "../rentals/lateOwner.js";
import { booleanFact } from "../rentals/passive.js";
import { rentalColumnsOf } from "../schedule-e/columns.js";
import { line21Amount } from "../schedule-e/lines.js";
import { activitiesByPart, type PassiveActivity } from "./activities.js";

/*
 * Each part's property rows, undefined while it waits; waitingKeys are the
 * facts to ask again while either part waits (never empty then).
 */
export interface PassiveRentals {
  part4?: PassiveActivity[];
  part5?: PassiveActivity[];
  waitingKeys: string[];
}

/*
 * The properties' gains and losses on property sold, each loss in full as Parts IV
 * and V take it (activities.ts). Form 4797's resolver runs after the K-1 stage, so
 * they come from the sale facts (4797/saleAmount.ts). The stage reads each row's
 * overall amount alone, so the parts of Form 4797 are one amount here. Undefined
 * while the sales alone do not give one: a sale Form 4797 cannot figure, a raised
 * basis (8582-cr/basisIncrease.ts), or a like-kind exchange.
 */
function soldPropertyOf(
  facts: ResolverInputs["facts"],
  propertyKeys: ReadonlySet<string>,
): Form4797Activities | undefined {
  const isHere = ({ rentalId }: { rentalId?: string }) =>
    rentalId !== undefined && propertyKeys.has(makeRentalFactKey(rentalId));
  const exchanges = readLikeKindExchangeFacts(facts).facts;
  if (exchanges.some(({ value }) => isHere(value.givenUp))) return undefined;
  const amounts = saleAmounts(facts);
  const raised = basisIncreasesBySale(facts);
  const totals = new Map<string, number>();
  for (const { key, value } of readBusinessPropertySaleFacts(facts).sales) {
    if (!isHere(value)) continue;
    const amount = amounts.get(key);
    if (amount === undefined || "gap" in amount || raised.has(key)) return undefined;
    const property = makeRentalFactKey(value.rentalId ?? "");
    totals.set(property, sum(totals.get(property), amount.gainOrLoss));
  }
  return {
    amounts: [...totals].map(([key, total]) => ({ key, ordinary: 0, total })),
    waiting: false,
  };
}

/* Undefined while a property's gain or loss on property sold is not known. */
export function passiveRentalsOf(inputs: ResolverInputs): PassiveRentals | undefined {
  const columns = rentalColumnsOf(inputs);
  const propertyKeys = new Set((columns.properties ?? []).map((property) => property.factKey));
  const form4797Activities = soldPropertyOf(inputs.facts, propertyKeys);
  if (form4797Activities === undefined) return undefined;
  const filingStatus = filingStatusOf(inputs);
  const livedApart = booleanFact(inputs.factByKey.get(SPOUSE_KEYS.livedApartAllYear));
  const lateOwnerRentals = lateOwnersOnForm8582(
    inputs.facts,
    (columns.properties ?? []).map(({ factKey, value }) => ({ key: factKey, value })),
  );
  const parts = activitiesByPart(
    {
      rentalProperties: columns.properties,
      rentalPropertiesOverflow: columns.overflow,
      filingStatus,
      livedApartFromSpouseAllYear: livedApart,
      form4797Activities,
      lateOwnerRentals,
    },
    (_, property) => line21Amount(property.value),
  );
  if (parts?.part4 && parts.part5) return { ...parts, waitingKeys: [] };
  const livedApartKey =
    filingStatus === "married_filing_separately" && livedApart === undefined
      ? [SPOUSE_KEYS.livedApartAllYear]
      : [];
  return {
    part4: parts?.part4,
    part5: parts?.part5,
    waitingKeys: [...columns.keys, ...livedApartKey],
  };
}
