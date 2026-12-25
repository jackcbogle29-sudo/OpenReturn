/*
 * Schedule B line 1 and the Forms 1099-OID (incomeForForms.ts `oid`): a payer
 * row for each account, and the OID Adjustment below the subtotal.
 */

import { isOidFactKey, oidAccountOf } from "../../facts/index.js";
import type { OidAsInterest } from "../../incomeForForms.js";
import { roundDollars, sum } from "../../money.js";
import { factsInCategory, type ResolverInputs } from "../../resolverInputs.js";
import type { PayerAmount } from "./filingInfo.js";

export const OID_ADJUSTMENT = "OID Adjustment";

const oidForms = (inputs: ResolverInputs) =>
  factsInCategory(inputs, "investment_income")
    .filter((row) => isOidFactKey(row.key))
    .map((row) => ({ key: row.key, value: row.value as OidAsInterest }));

/*
 * One row for all the bonds of an account, with the amounts as printed: "from
 * a brokerage firm, list the firm's name as the payer and enter the total
 * interest shown on that form" (irs-1040sb-face-2025::sec::face-part-i::b01).
 * Line 1 has 14 rows, and an account can hold more bonds than that.
 */
export function oidPayerRows(inputs: ResolverInputs): PayerAmount[] {
  const accounts = new Map<string, PayerAmount>();
  for (const { key, value } of oidForms(inputs)) {
    const row = accounts.get(oidAccountOf(key));
    accounts.set(oidAccountOf(key), {
      fromOid: true,
      payerName: row?.payerName ?? value.payerName,
      amount: sum(row?.amount, value.oid.listed),
    });
  }
  return [...accounts.values()].filter((row) => row.amount !== 0);
}

export interface OidAdjustment {
  /* The OID Adjustment row; its amount is undefined while an answer is missing, or it is a gap. */
  rows: PayerAmount[];
  /* The forms whose OID on the return is not the OID they print, or is a gap. */
  factKeys: string[];
}

/*
 * "If you are reporting OID in an amount less than the amount shown in box 1 or
 * box 8 of Form 1099-OID, follow the rules earlier under Nominees", with "OID
 * Adjustment" as the label (irs-1040sb-inst-2025::sec::line-1::b03, b04). Pub.
 * 1212 adds the same row to report more OID than printed, and for a deflation
 * adjustment. The row is the net of every form, rounded once.
 */
export function oidAdjustment(inputs: ResolverInputs): OidAdjustment {
  const forms = oidForms(inputs);
  const held = forms.filter(({ value }) => value.oid.held !== undefined);
  const gaps = held.filter(({ value }) => value.oid.held?.gap !== undefined);
  const adjusted = forms.filter(({ value }) => value.oid.adjustment !== 0);
  const row = { payerName: OID_ADJUSTMENT, belowSubtotal: true };
  const factKeys = [...gaps, ...adjusted].map(({ key }) => key);
  if (held.length > 0) {
    return { rows: [{ ...row, amount: undefined, gap: gaps[0]?.value.oid.held?.gap }], factKeys };
  }
  const amount = roundDollars(-sum(...adjusted.map(({ value }) => value.oid.adjustment)));
  return { rows: amount === 0 ? [] : [{ ...row, amount }], factKeys };
}
