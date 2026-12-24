/*
 * The 2025 estimated tax payments: the filer's own, and with its day what
 * a trust or estate paid and gave to the beneficiary (Schedule K-1 (Form 1041)
 * box 13 code A). "The beneficiary treats this amount as a payment of estimated
 * tax. To figure any underpayment and penalty on Form 2210 ..., treat the amount
 * entered in box 13, code A, as an estimated tax payment made on January 15,
 * 2026" (irs-1041k1-inst-2025::sec::box-13-credits-and-credit-recapture::b01).
 * Form 1040 line 26 adds it (irs-1040se-inst-2025::sec::part-iii::b02), so line
 * 26, Form 2210 and Form 2210-F read one list. No loss limit changes a payment.
 */

import { getEstimatedTaxPaymentFacts, type EstimatedTaxPaymentFact } from "../../facts/index.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { k1EntitiesWithRoute } from "../passThrough/receipts.js";

const TRUST_PAYMENT_DATE = "2026-01-15";

export function estimatedTaxPayments(inputs: ResolverInputs): EstimatedTaxPaymentFact[] {
  const fromTrusts = k1EntitiesWithRoute(inputs, "form_1040_line_26").flatMap(({ entity, item }) =>
    item.amount === undefined
      ? []
      : [{ key: entity.key, value: { date: TRUST_PAYMENT_DATE, amount: item.amount } }],
  );
  return [...getEstimatedTaxPaymentFacts(inputs.facts), ...fromTrusts];
}
