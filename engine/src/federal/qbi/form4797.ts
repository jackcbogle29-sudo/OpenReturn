/*
 * Form 4797's part of a business's QBI. "Ordinary business income or loss is
 * generally included in QBI ... a section 1231 gain or loss is only includible
 * in QBI if it isn't capital gain or loss"
 * (irs-8995-inst-2025::sec::determining-your-qualified-business::b06). So a
 * Schedule C business, or a rental that is a QBI trade or business, takes the
 * ordinary amount of the property it sold: the Part II rows, the Part III
 * recapture and its share of line 11 or 12 (4797/activities.ts).
 */

import type { ResolverInputs } from "../../resolverInputs.js";
import type { Form4797Activities } from "../4797/activities.js";
import { resolve4797Info } from "../4797/resolveInfo.js";
import { isActivityOfK1 } from "../passThrough/activityType.js";
import type { QbiBusiness } from "./filingInfo.js";

const K1_SECTION_1231_GAP =
  "The K-1's section 1231 gain or loss ends as ordinary income or loss on Form 4797 (line 11 or 12), so it can be part of the QBI (irs-8995-inst-2025::sec::determining-your-qualified-business::b06), and the section 199A statement does not say how much of it is.";

/*
 * A K-1's section 1231 amount on Form 4797 (4797/k1Section1231.ts). One that stays
 * capital gain is not QBI, and the statement's amount stands; one that ends
 * ordinary "may include items that aren't includible" or leave them out
 * (irs-1120sk1-inst-2025::sec::box-17-other-information::b12): a gap.
 */
function withK1Section1231(business: QbiBusiness, activities: Form4797Activities): QbiBusiness {
  const own = activities.amounts.filter(({ key }) => isActivityOfK1(key, business.factKey));
  if (own.length === 0 || business.qbiGap !== undefined) return business;
  if (activities.waiting) return { ...business, statementQbi: undefined };
  if (activities.ordinaryGap) {
    return { ...business, qbiGap: `Form 4797: ${activities.ordinaryGap}` };
  }
  return own.some(({ ordinary }) => ordinary !== 0)
    ? { ...business, qbiGap: `${business.name}: ${K1_SECTION_1231_GAP}` }
    : business;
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
