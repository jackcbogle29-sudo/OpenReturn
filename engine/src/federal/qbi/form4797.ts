/*
 * Form 4797's part of a business's QBI. "Ordinary business income or loss is
 * generally included in QBI ... a section 1231 gain or loss is only includible
 * in QBI if it isn't capital gain or loss"
 * (irs-8995-inst-2025::sec::determining-your-qualified-business::b06). So a
 * Schedule C business, or a rental that is a QBI trade or business, takes the
 * ordinary amount of the property it sold: the Part II rows, the Part III
 * recapture and its share of line 11 or 12 (4797/activities.ts).
 */

import type { Section199AStatement } from "../../facts/index.js";
import { sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import type { Form4797Activities } from "../4797/activities.js";
import { resolve4797Info } from "../4797/resolveInfo.js";
import { isActivityOfK1, isSection1231 } from "../passThrough/activityType.js";
import type { RoutedEntity } from "../passThrough/routing.js";
import type { QbiBusiness } from "./filingInfo.js";

const K1_SECTION_1231_GAP =
  "The K-1's section 1231 gain or loss ends as ordinary income or loss on Form 4797 (line 11 or 12), so it can be part of the QBI (irs-8995-inst-2025::sec::determining-your-qualified-business::b06), and the section 199A statement does not say how much of it is: a loss carried from an earlier year is in it, or the activities' amounts cancel.";

/*
 * What part of the K-1's section 1231 gain or loss is on this trade's line of the
 * section 199A statement. The statement lists the section 1231 items apart from the
 * ordinary business income, and an item on it is QBI only as the owner's return
 * treats it ("To figure if the item of income, gain, deduction, or loss is
 * included in QBI, you must look to how it’s reported on your federal income tax
 * return", irs-8995-inst-2025::sec::determining-your-qualified-business::b05).
 */
export function section1231ShareOf(
  routed: RoutedEntity,
  statement: Section199AStatement,
): QbiBusiness["section1231Share"] {
  const items = routed.entity.items.filter(isSection1231);
  const carried = routed.kind === "routed" ? routed.allowed.filter(isSection1231) : [];
  if (carried.some((item) => item.fromPriorYear === true)) return "unknown";
  if (items.length === 0) return undefined;
  if (statement.section1231Income === undefined) return "unstated";
  const whole = sum(...items.map((item) => item.amount));
  return whole === 0 ? "unknown" : statement.section1231Income / whole;
}

/*
 * A K-1's section 1231 amount on Form 4797 (4797/k1Section1231.ts). One that stays
 * capital gain is not QBI, and the statement's QBI stands. Of one that ends as
 * ordinary income or loss, the part on the statement's section 1231 line is QBI:
 * all of a net loss (line 11), or the gain that line 12 makes ordinary.
 */
function withK1Section1231(business: QbiBusiness, activities: Form4797Activities): QbiBusiness {
  const own = activities.amounts.filter(({ key }) => isActivityOfK1(key, business.factKey));
  const share = business.section1231Share;
  if (own.length === 0 || share === 0 || business.qbiGap !== undefined) return business;
  if (activities.waiting) return { ...business, statementQbi: undefined };
  if (activities.ordinaryGap) {
    return { ...business, qbiGap: `Form 4797: ${activities.ordinaryGap}` };
  }
  const ordinary = sum(...own.map((each) => each.ordinary));
  if (ordinary === 0) return business;
  if (share === "unstated") {
    return { ...business, statementQbi: undefined, section1231LineWaits: true };
  }
  if (typeof share !== "number") {
    return { ...business, qbiGap: `${business.name}: ${K1_SECTION_1231_GAP}` };
  }
  const statementQbi = business.statementQbi;
  return statementQbi === undefined
    ? business
    : { ...business, statementQbi: statementQbi + ordinary * share };
}

export function withForm4797(inputs: ResolverInputs, businesses: QbiBusiness[]): QbiBusiness[] {
  const activities = resolve4797Info(inputs).form4797Activities;
  if (activities === undefined) return businesses;
  return businesses.map((business) => {
    if (business.kind === "passThrough") return withK1Section1231(business, activities);
    if (activities.waiting) return { ...business, form4797Waits: true };
    const entry = activities.amounts.find((each) => each.key === business.factKey);
    const gapHolds = entry !== undefined || activities.amounts.length === 0;
    if (activities.ordinaryGap && gapHolds) {
      return { ...business, qbiGap: business.qbiGap ?? `Form 4797: ${activities.ordinaryGap}` };
    }
    return entry === undefined ? business : { ...business, form4797Ordinary: entry.ordinary };
  });
}
