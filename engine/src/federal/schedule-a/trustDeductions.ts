/*
 * The itemized deductions of a Schedule K-1. A partnership's or an S
 * corporation's expense that its statement says line 16 lists, such as "Amortizable
 * bond premium on bonds acquired before October 23, 1986", goes on line 16
 * (irs-1040sa-inst-2025::sec::other-itemized-deductions-2::b01). A beneficiary's
 * (Form 1041) are:
 *
 * - box 10, the estate tax on income in respect of a decedent: "You may claim
 *   this amount on line 16 of Schedule A"
 *   (irs-1041k1-inst-2025::sec::box-10-estate-tax-deduction-including-certain::b01);
 * - box 11 code B, an ended trust's excess itemized deductions: "you may deduct
 *   the excess deductions shown in box 11, code B, on the applicable line of
 *   Schedule A" (::box-11-code-b-excess-deductions-on::b01). The trust's
 *   statement says what each one is, and the K-1's `kind` copies it: state
 *   income tax on line 5a, real estate tax on line 5b, personal property tax on
 *   line 5c, each before the line 5e limit, because the deduction "remains
 *   subject to any additional applicable limitation"
 *   (cfr-26-2025::sec::s1.642(h)-2::b-1).
 *
 * Any other kind is a gap on line 16. Interest is one: the home mortgage limit
 * and the investment income limit still apply to the beneficiary, and the K-1
 * states neither the mortgage nor what the debt was for.
 */

import type { K1BoxKind } from "../../facts/index.js";
import { roundDollars, sum } from "../../money.js";
import { entityTitle } from "../passThrough/items.js";
import { joinReceipts, type Receipt, type ReceivedItem } from "../passThrough/receipts.js";

export interface TrustDeductions {
  /* Cents kept, each added to the filer's own amount before the line rounds. */
  stateIncomeTax: number;
  realEstateTax: number;
  personalPropertyTax: number;
  estateTax: number;
  /* Line 16: each listed expense of a partnership or an S corporation, cents kept. */
  listedExpenses: Array<{ description: string; amount: number }>;
  /* A K-1 with one of these items waits: lines 5, 7, 16 and 17 wait with it. */
  waits?: boolean;
  /* An item this file has no line for, or a K-1 that is a gap itself. */
  gap?: string;
}

const NONE: TrustDeductions = {
  stateIncomeTax: 0,
  realEstateTax: 0,
  personalPropertyTax: 0,
  estateTax: 0,
  listedExpenses: [],
};

const TAX_KINDS: ReadonlyArray<K1BoxKind | undefined> = [
  "state_income_tax",
  "real_estate_tax",
  "personal_property_tax",
];

const NAMES: Partial<Record<K1BoxKind, string>> = {
  home_mortgage_interest: "home mortgage interest",
  investment_interest: "investment interest",
};

function unplacedReason({ entity, item }: ReceivedItem): string {
  const what = (item.kind && NAMES[item.kind]) ?? "a deduction that is not a tax";
  return `${entityTitle(entity)}: the excess deductions on termination (box 11 code B) include ${what}, and the engine takes only state income, real estate and personal property taxes from that box.`;
}

/* The two receipts as Schedule A's amounts: the items for line 16, and an ended trust's excess deductions. */
export function trustDeductions(line16: Receipt, excess: Receipt): TrustDeductions {
  const joined = joinReceipts(line16, excess);
  if (joined.kind === "waiting") return { ...NONE, waits: true };
  if (joined.kind === "unsupported") return { ...NONE, gap: joined.reason };
  const itemized = excess.kind === "received" ? excess.items : [];
  const onLine16 = line16.kind === "received" ? line16.items : [];
  const isEstateTax = ({ item }: ReceivedItem) => item.type === "estate_tax_deduction";
  const total = (items: readonly ReceivedItem[]) => sum(...items.map(({ item }) => item.amount));
  const ofKind = (kind: K1BoxKind) => total(itemized.filter(({ item }) => item.kind === kind));
  const unplaced = itemized.filter(({ item }) => !TAX_KINDS.includes(item.kind));
  return {
    stateIncomeTax: ofKind("state_income_tax"),
    realEstateTax: ofKind("real_estate_tax"),
    personalPropertyTax: ofKind("personal_property_tax"),
    estateTax: total(onLine16.filter(isEstateTax)),
    listedExpenses: onLine16
      .filter((each) => !isEstateTax(each))
      .map(({ entity, item }) => ({
        description: item.description ?? `Itemized deduction, ${entity.name}`,
        amount: item.amount ?? 0,
      })),
    gap: unplaced.length > 0 ? unplaced.map(unplacedReason).join(" ") : undefined,
  };
}

/* A tax line: the filer's own amount as it is, or with the trusts' part in whole dollars; blank while a K-1 waits. */
export function withTrustTax(
  own: number | undefined,
  trust: TrustDeductions | undefined,
  tax: "stateIncomeTax" | "realEstateTax" | "personalPropertyTax",
): number | undefined {
  if (trust?.waits) return undefined;
  const amount = trust?.[tax] ?? 0;
  return amount === 0 ? own : roundDollars(sum(own, amount));
}
