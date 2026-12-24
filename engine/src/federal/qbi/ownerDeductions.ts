/*
 * A partner's own deductions for a partnership (the deductible part of
 * self-employment tax, the health insurance of Form 7206) when the K-1's section
 * 199A statement has several trades or businesses. They come off the
 * partnership's QBI (qbi/lines.ts), and no paper says which of the trades they
 * are for. Form 8995 only adds the rows (line 2), so there the split moves no
 * dollar: each trade with a profit carries its share of them. Form 8995-A
 * limits each trade by its own wages, so there the rows are a gap.
 */

import { isPartnershipK1Form, k1FormOfKey } from "../../facts/index.js";
import { atLeast, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { resolve7206Info } from "../7206/resolveInfo.js";
import type { QbiBusiness } from "./filingInfo.js";
import { qbiIncomeMayExceedThreshold } from "./incomeBound.js";

const SEVERAL_TRADES = (name: string) =>
  `${name}: the owner's deductible part of self-employment tax and self-employed health insurance deduction come off the partnership's QBI (irs-8995a-inst-2025::sec::determining-your-qbi-deduction::b15), and the section 199A statement has several trades or businesses: nothing says which one they are for.`;

export function withOwnerDeductionParts(
  inputs: ResolverInputs,
  businesses: QbiBusiness[],
): QbiBusiness[] {
  const isShared = (business: QbiBusiness) =>
    business.statementRow !== undefined && isPartnershipK1Form(k1FormOfKey(business.factKey));
  if (!businesses.some(isShared)) return businesses;
  const plans = resolve7206Info(inputs).form7206Plans ?? [];
  const profitOf = (business: QbiBusiness) => atLeast(0, business.statementQbi);
  return businesses.map((business) => {
    const hasDeduction =
      business.selfEmploymentShare !== 0 ||
      plans.some((plan) => plan.businessKey === business.factKey);
    if (!isShared(business) || !hasDeduction) return business;
    if (qbiIncomeMayExceedThreshold(inputs)) {
      return { ...business, qbiGap: business.qbiGap ?? SEVERAL_TRADES(business.name) };
    }
    const total = sum(
      ...businesses.filter((each) => each.factKey === business.factKey).map(profitOf),
    );
    const firstRow = business.statementRow === 0 ? 1 : 0;
    return {
      ...business,
      ownerDeductionPart: total > 0 ? profitOf(business) / total : firstRow,
    };
  });
}
