/*
 * What Form 8958 gives the return, for Form 1040 (1040/communityProperty.ts).
 * "On the appropriate lines of your separate return, list only your share of
 * the income and deductions" (irs-pub-555-2025::sec::separate-return-preparation::b01):
 * the filer reports column B. The engine's lines read the filer's own
 * documents, which hold the filer's own items in full (column A). So each
 * group of items gives two totals: column B, and column A of the items whose
 * owner is the filer. For pay, match that total to the papers before
 * replacing it, so item-by-item rounding cannot add or drop a dollar.
 *
 * The groups follow the Form 1040 line that takes the items: wages (line 1a)
 * and their withholding (line 25a), the other withholding (line 25b), interest
 * (2b), dividends (3a, 3b), the Schedule 1 income of Form 8958 lines 4, 5 and 8
 * (line 8), capital gains (7a), pensions (5b), social security (6a, 6b), the
 * self-employment tax (lines 10 and 23), joint estimated tax (26) and the
 * other items of line 12 (line 9, the first line an item of unknown kind can
 * reach).
 */

import {
  COMMUNITY_PROPERTY_PAY_KEYS,
  type CommunityPropertyItemFact,
  type CommunityPropertyItemFactValue,
} from "../../facts/index.js";
import { roundDollars, roundToPlaces, sum } from "../../money.js";
import type { ContextState } from "./form.js";
import { rowOf, splitOf, withholdingRow, type Form8958Row } from "./lines.js";

export type ShareGroup =
  | "wages"
  | "wageWithholding"
  | "otherWithholding"
  | "interest"
  | "dividends"
  | "scheduleOneIncome"
  | "capitalGain"
  | "ira"
  | "pension"
  | "socialSecurity"
  | "selfEmploymentTax"
  | "estimatedPayments"
  | "otherItems";

/*
 * One group: an answer still missing, a gap, or the two totals. `ownItems` is
 * undefined when an item does not say whose it is. For wages and withholding
 * it is the amount actually replaced on the paper return (matchedPay).
 */
export type GroupShare =
  | { kind: "waits"; hasSplit?: boolean; missingItemKeys?: string[] }
  | { kind: "gap"; reason: string; hasSplit?: boolean }
  | {
      kind: "amounts";
      taxpayerShare: number;
      ownItems: number | undefined;
      hasSplit?: boolean;
      additionalWagesForMagi?: number;
    };

export type Form8958Shares = Partial<Record<ShareGroup, GroupShare>>;

const LINE_GROUP: Record<CommunityPropertyItemFactValue["line"], ShareGroup> = {
  wages: "wages",
  interest: "interest",
  dividends: "dividends",
  state_income_tax_refund: "scheduleOneIncome",
  self_employment_income: "scheduleOneIncome",
  capital_gain_or_loss: "capitalGain",
  pension: "pension",
  rents_royalties_partnerships_estates_trusts: "scheduleOneIncome",
  self_employment_tax: "selfEmploymentTax",
  other: "otherItems",
};

export function isItemLine(line: unknown): boolean {
  return typeof line === "string" && Object.hasOwn(LINE_GROUP, line);
}

function incomeGroup(item: CommunityPropertyItemFactValue): ShareGroup {
  if (item.kind === "ira") return "ira";
  if (item.kind === "social_security") return "socialSecurity";
  if (item.kind === "joint_estimated_tax_payments") return "estimatedPayments";
  return LINE_GROUP[item.line];
}

const withholdingGroup = (item: CommunityPropertyItemFactValue): ShareGroup =>
  item.line === "wages" ? "wageWithholding" : "otherWithholding";

interface Member {
  fact: CommunityPropertyItemFact;
  amount: number;
  makeRow: (fraction: number) => Form8958Row;
}

function membersByGroup(
  items: CommunityPropertyItemFact[],
  requireAll: boolean,
): Map<ShareGroup, Member[]> {
  const groups = new Map<ShareGroup, Member[]>();
  const add = (group: ShareGroup, member: Member) =>
    groups.set(group, [...(groups.get(group) ?? []), member]);
  for (const fact of items) {
    if (requireAll && !isItemLine(fact.value.line)) continue;
    const { description, amount, federalWithholding = 0 } = fact.value;
    add(incomeGroup(fact.value), {
      fact,
      amount,
      makeRow: (fraction) => rowOf(description, amount, fraction),
    });
    // Keep the payer's real key even when the withholding still needs to be entered.
    if (federalWithholding === 0 && !(requireAll && fact.value.line === "wages")) continue;
    add(withholdingGroup(fact.value), {
      fact,
      amount: federalWithholding,
      makeRow: (fraction) => withholdingRow(description, federalWithholding, fraction),
    });
  }
  return groups;
}

/* Line 1a (including Form 2106) or W-2 box 2, plus any other pay on lines 1b–1h. */
export interface PayOnFile {
  w2: number;
  requireAll?: boolean;
  line1hWithholding?: number;
  other?: { total: number; printed: number };
  additionalWagesForMagi?: number;
  waits?: boolean;
  gap?: string;
}

/*
 * Pay stated in whole dollars can differ from the papers by 50 cents per
 * item. Keep cents until we know what remains (irs-1040-inst-2025::sec::rounding-off-to-whole::b01).
 * The amount replaced on the return is the sum of the original printed lines
 * less that remainder. This keeps lines 1b–1h in place and lets earned-income
 * worksheets undo exactly the same change to line 1a.
 */
function matchedPay(
  file: PayOnFile,
  own: Member[],
  taxpayerShare: number,
  hasSplit: boolean,
): GroupShare {
  if (file.waits) return { kind: "waits", hasSplit };
  const stated = sum(...own.map((member) => member.amount));
  const difference = roundToPlaces(sum(file.w2, file.other?.total) - stated, 2);
  const allowance = own.filter(({ amount }) => amount !== 0).length * 0.5;
  /*
   * When known pay covers the items, lines 1e and 1f can settle after the split.
   * Only a shortfall needs the unresolved pay from another form.
   */
  if (difference < -allowance || (file.requireAll && difference > allowance)) {
    if (difference < 0 && file.gap) return { kind: "gap", reason: file.gap, hasSplit };
    const missingItemKeys = own.length
      ? own.map(({ fact }) => fact.key)
      : [COMMUNITY_PROPERTY_PAY_KEYS.taxpayer];
    return { kind: "waits", hasSplit, missingItemKeys };
  }
  const remaining = difference <= allowance ? 0 : roundDollars(difference);
  const printedOther = file.other?.printed ?? 0;
  const ownItems = roundDollars(file.w2) + printedOther - remaining;
  if (hasSplit && remaining + taxpayerShare < printedOther) {
    return {
      kind: "gap",
      hasSplit,
      reason:
        "Form 8958 would make Form 1040 line 1a negative, so a preparer must divide the pay on lines 1b through 1h.",
    };
  }
  return {
    kind: "amounts",
    ownItems,
    taxpayerShare: hasSplit ? taxpayerShare : ownItems,
    hasSplit,
    additionalWagesForMagi: hasSplit ? file.additionalWagesForMagi : undefined,
  };
}

function groupShare(
  group: ShareGroup,
  members: Member[],
  context: ContextState,
  estimatedPaid: number,
  file?: PayOnFile,
): GroupShare {
  if (file?.requireAll && !members.length) return matchedPay(file, [], 0, false);
  if ("waits" in context) return { kind: "waits" };
  if ("gap" in context) return { kind: "gap", reason: context.gap };
  const rows: Array<{ member: Member; row: Form8958Row }> = [];
  // Equal pay can leave the totals unchanged even though both W-2s split.
  let hasSplit = false;
  for (const member of members) {
    const split = splitOf(member.fact.value, context);
    if ("missing" in split) return { kind: "waits" };
    if ("gap" in split) return { kind: "gap", reason: `${member.fact.key}: ${split.gap}.` };
    if (member.amount !== 0 && split.fraction > 0 && split.fraction < 1) hasSplit = true;
    rows.push({ member, row: member.makeRow(split.fraction) });
  }
  const taxpayerShare = sum(...rows.map(({ row }) => row.b));
  // Joint estimated tax has no owner: the filer's own payments are the stated payment facts.
  if (group === "estimatedPayments") {
    return { kind: "amounts", taxpayerShare, ownItems: estimatedPaid };
  }
  if (members.some(({ fact }) => fact.value.owner === undefined)) {
    return { kind: "amounts", taxpayerShare, ownItems: undefined, hasSplit };
  }
  const own = rows.filter(({ member }) => member.fact.value.owner === "taxpayer");
  if (file) {
    const stated = own
      .map(({ member }) => member)
      .filter(({ amount }) => file.requireAll || amount !== 0);
    return matchedPay(file, stated, taxpayerShare, hasSplit);
  }
  const ownItems = sum(...own.map(({ row }) => row.a));
  return { kind: "amounts", taxpayerShare, ownItems, hasSplit };
}

export function form8958Shares(
  items: CommunityPropertyItemFact[],
  context: ContextState,
  estimatedPaid: number,
  pay: Partial<Record<ShareGroup, PayOnFile>>,
): Form8958Shares {
  const groups = membersByGroup(items, pay.wageWithholding?.requireAll === true);
  // Even an empty list must reconcile to the documents after an explicit yes.
  for (const group of ["wages", "wageWithholding"] as const) {
    if (pay[group]?.requireAll && !groups.has(group)) groups.set(group, []);
  }
  return Object.fromEntries(
    [...groups].map(([group, members]) => [
      group,
      groupShare(group, members, context, estimatedPaid, pay[group]),
    ]),
  );
}
