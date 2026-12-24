/*
 * Form 461 line 3's business part: "capital gain net income limited to only gains and
 * losses attributable to a trade or business" (irs-461-inst-2025::sec::line-3::b01;
 * usc-26-2025::sec::s461::l-3-B). The taxpayer's answer decides. With no answer, the
 * K-1s show three kinds, and no other capital gain of the return is a business's
 * (QUESTIONS.md item 2):
 * - the part of a K-1's capital gains that its owner says is from the business's own
 *   property (the holding's businessCapitalGain);
 * - every capital gain or loss of a fund that trades for its owners' account: its
 *   trade is a business, whoever works in it ("the trade or business determination is
 *   made at that entity's level", ::who-must-file::b03);
 * - a section 1231 gain, which is a gain on property used in a business. It is a
 *   capital gain only as far as Form 4797 sends it to Schedule D line 11; the rest is
 *   on Form 461 line 4. A rental's goes by the answer that its rental income does
 *   (classify.ts).
 * FTB 3461 and Form 172 read the same amount.
 */

import { BUSINESS_LOSS_LIMIT_KEYS } from "../../facts/index.js";
import { atLeast, numberOrBlank, roundDollars, sum } from "../../money.js";
import { num, type ResolverInputs } from "../../resolverInputs.js";
import { scheduleDGainFromForm4797 } from "../4797/receivers.js";
import { resolve4797Info } from "../4797/resolveInfo.js";
import { activityTypeOf } from "../passThrough/activityType.js";
import { RENTAL_TYPES } from "../passThrough/itemTypes.js";
import { businessPropertyGain } from "../passThrough/otherFormIncome.js";
import {
  receivedAmounts,
  receivedOnReturn,
  routedOnReturn,
  type ReceivedItem,
} from "../passThrough/receipts.js";
import type { Route } from "../passThrough/routes.js";
import { rentalAnswerKey } from "./classify.js";

/* The Schedule D gains and losses of a K-1; Form 6781's 60/40 split is all on Schedule D too. */
const CAPITAL_GAIN_ROUTES: ReadonlyArray<Route> = [
  "schedule_d_line_5",
  "schedule_d_line_12",
  "form_6781_line_1",
];

const itemsAt = (inputs: ResolverInputs, route: Route): ReceivedItem[] =>
  receivedAmounts(receivedOnReturn(inputs, route)).filter(({ item }) => (item.amount ?? 0) !== 0);
const totalOf = (items: ReadonlyArray<ReceivedItem>) =>
  sum(...items.map(({ item }) => item.amount));

/* The K-1s' section 1231 amounts of a rental whose business answer is missing. */
function openRentalKeys(inputs: ResolverInputs, items: ReadonlyArray<ReceivedItem>): string[] {
  const keys = items.filter(isRental).map(({ entity }) => rentalAnswerKey(entity.key));
  return keys.filter((key) => typeof inputs.factByKey.get(key) !== "boolean");
}

function isRental({ item }: ReceivedItem): boolean {
  const type = activityTypeOf(item);
  return type !== undefined && RENTAL_TYPES.includes(type);
}

/* The net gain (a net loss below 0), undefined when nothing on the return says that there is one; and the answers it waits on. */
export function businessCapitalGain(inputs: ResolverInputs): {
  amount?: number;
  waitsOn: string[];
} {
  const stated = num(inputs, BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain);
  if (stated !== undefined) return { amount: roundDollars(stated), waitsOn: [] };
  const ofFunds = CAPITAL_GAIN_ROUTES.flatMap((route) => itemsAt(inputs, route)).filter(
    ({ entity }) => entity.holding?.tradesFinancialInstruments === true,
  );
  const ofOwnProperty = sum(
    ...routedOnReturn(inputs)
      .filter(({ entity }) => entity.holding?.tradesFinancialInstruments !== true)
      .map((routed) =>
        routed.kind === "waiting" ? 0 : businessPropertyGain(routed.entity, routed.allowed),
      ),
  );
  const section1231 = itemsAt(inputs, "form_4797_line_2");
  const waitsOn = openRentalKeys(inputs, section1231);
  if (ofFunds.length === 0 && section1231.length === 0 && ofOwnProperty === 0) return { waitsOn };
  const ofBusinesses = section1231.filter(
    (each) => !isRental(each) || inputs.factByKey.get(rentalAnswerKey(each.entity.key)) === true,
  );
  const onScheduleD = numberOrBlank(scheduleDGainFromForm4797(resolve4797Info(inputs))) ?? 0;
  const property = Math.min(atLeast(0, totalOf(ofBusinesses)), onScheduleD);
  return { amount: roundDollars(sum(totalOf(ofFunds), ofOwnProperty, property)), waitsOn };
}
