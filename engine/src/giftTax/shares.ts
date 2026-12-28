import { roundDollars } from "../money.js";
import {
  contributionQuestion,
  limits,
  type Gift,
  type GiftInput,
  type Owner,
  type Share,
} from "./input.js";

export type Review = { stops: Set<string>; questions: Set<string>; reasons: Set<string> };
const label = (name: string) => name.normalize().trim().replace(/\s+/gu, " ");
// Compare ß/ẞ/SS and both forms of Greek sigma alike, preserving accents and the display label.
export const key = (name: string) =>
  label(name).toLowerCase().toUpperCase().toLowerCase().normalize();
export function total(shares: Share[], name: string) {
  // Twentieths of a cent also cover halves, two recipients and a running fifth.
  return (
    shares
      .filter((share) => key(share.to) === key(name))
      .reduce((units, share) => units + roundDollars(share.amount * 2000), 0) / 2000
  );
}

// Include the totals even when no rows go on a return. Only the giver can resolve nicknames.
export function recipientTotals(shares: Share[]) {
  const names = new Map<string, string>();
  for (const { to } of shares) {
    if (!names.has(key(to))) names.set(key(to), label(to));
  }
  return [...names.values()].map((to) => ({ to, amount: total(shares, to) }));
}

// IRC 2503(e), Form 709 instructions, Transfers Not Subject to the Gift Tax.
function payment(gift: Gift, review: Review) {
  if (gift.direct === undefined) {
    review.questions.add(
      "Was tuition or medical care paid straight to the school, provider or insurer?",
    );
    return 0;
  }
  if (!gift.direct) return gift.amount;
  if (gift.kind === "tuition") return 0;
  if (gift.reimbursed === undefined || gift.reimbursed > gift.amount) {
    review.questions.add(
      "How much of the medical payment did insurance reimburse, including zero?",
    );
    return 0;
  }
  return gift.reimbursed;
}
function account(gift: Gift, review: Review) {
  const year = Number(gift.date.slice(0, 4));
  if (gift.cashContribution === undefined) review.questions.add(contributionQuestion);
  if (gift.cashContribution === false)
    review.stops.add("Have a preparer review the noncash Trump account transfer.");
  if (gift.date < "2026-07-04")
    review.stops.add("Trump accounts could not receive contributions before July 4, 2026.");
  else if (gift.birthYear === undefined || gift.birthYear > year)
    review.questions.add("What year was the Trump account beneficiary born?");
  else if (year - gift.birthYear >= 18)
    review.stops.add("Trump account contribution in or after the year the child turns 18.");
  return gift.amount;
}

function amount(gift: Gift, review: Review): number {
  switch (gift.kind) {
    case "medical":
    case "tuition":
      return payment(gift, review);
    case "political":
    case "501(c)(4)-(6)":
    case "own revocable trust":
    case "bank signer":
    case "outside contribution":
      return 0;
    case "below-market loan":
      if (gift.investment || gift.amount > 10000 || (gift.loanPeak ?? 0) > 10000)
        review.stops.add("Review the below-market loan under section 7872.");
      else if (
        gift.investment === undefined ||
        gift.loanPeak === undefined ||
        gift.loanPeak < gift.amount
      )
        review.questions.add(
          "What was the highest loan balance between them, and did it finance investments?",
        );
      return 0;
    case "future interest":
      review.reasons.add("A future interest must be reported even below the annual limit.");
      review.stops.add("A preparer must handle this future interest.");
      return gift.amount;
    case "Trump account":
      return account(gift, review);
    case "cash":
    case "check":
    case "529":
    case "spouse":
    case "charity":
      return gift.amount;
    default:
      review.stops.add(
        "A preparer must review this " +
          (gift.kind === "other" && gift.detail ? gift.detail : gift.kind) +
          " transfer.",
      );
      return 0;
  }
}

/*
 * Rev. Rul. 96-56, Holding. For an ordinary unconditional personal check the
 * donee's qualifying deposit can complete the gift before the bank pays.
 */
function transfer(data: GiftInput, gift: Gift, source: number, review: Review): Share[] {
  // 26 CFR 25.2503-6(b)(3) uses the date the donee receives reimbursement.
  const delayed = gift.kind === "medical" && gift.direct && (gift.reimbursed ?? 0) > 0;
  const date = delayed ? gift.reimbursedOn : gift.kind === "check" ? gift.deposited : gift.date;
  if (!date || date < gift.date) {
    review.questions.add(
      delayed
        ? "When did the recipient get the insurance reimbursement?"
        : "When was the check deposited or cashed? Confirm the completion date.",
    );
    return [];
  }
  if (!date.startsWith(String(data.year))) {
    if (!delayed && gift.kind !== "check")
      review.questions.add(
        "Separate gifts by year. Check the date for " + gift.to.join(" and ") + ".",
      );
    return [];
  }
  const shared = gift.owner === "community" || gift.owner === "joint";
  if (shared && data.household !== "married")
    review.stops.add("Review shared property outside a full year of marriage.");
  if (
    new Set(gift.to.map(key)).size !== gift.to.length ||
    (gift.to.length > 1 && !["cash", "check"].includes(gift.kind))
  ) {
    review.questions.add(
      "Give distinct recipients and the amount each received for this transfer.",
    );
    return [];
  }
  if (gift.kind === "spouse" && gift.marriedThen === undefined) {
    review.questions.add("Were you married on the day of this gift?");
    return [];
  }
  const value = amount(gift, review);
  if (!value) return [];
  const kind = gift.kind === "spouse" && !gift.marriedThen ? "cash" : gift.kind;
  return gift.to.map((to) => ({
    to,
    date,
    kind,
    amount: value / gift.to.length / (shared ? 2 : 1),
    source,
  }));
}

function spouseGifts(data: GiftInput, shares: Share[], review: Review) {
  // Sections 2523(a),(i) and 6019. Test the year's outright transfers, not one at a time.
  const spouse = shares.filter((share) => share.kind === "spouse");
  if (!spouse.length) return;
  if (data.household === "single" || data.household === "domestic partners")
    review.questions.add("Check marriage status on the gift date.");
  const names = new Set(spouse.map((gift) => key(gift.to)));
  const first = spouse.reduce((earliest, gift) => (earliest.date <= gift.date ? earliest : gift));
  for (const share of shares) {
    if (!names.has(key(share.to))) continue;
    // §2503(b)(1) excludes the "first" gifts. Do not grant another exclusion after divorce.
    if (share.kind !== "spouse" && share.date > first.date)
      review.stops.add(
        "Have a preparer check the annual exclusion for gifts to the same person before and after divorce.",
      );
    share.to = first.to;
  }
  const limit = limits[data.year].spouse;
  // 26 CFR 25.2523(i)-1(c)(1): the higher limit is "in lieu of" the ordinary one.
  if (total(shares, first.to) <= limit) return;
  const citizenship = spouse.map((share) => data.gifts[share.source]!.citizen);
  if (citizenship.includes(undefined))
    review.questions.add("Was the spouse a US citizen on each gift date?");
  else if (citizenship.includes(true) && citizenship.includes(false))
    review.stops.add("The spouse's citizenship changed during the year.");
  else if (citizenship.includes(false)) {
    review.reasons.add("Total gifts to the same noncitizen spouse exceed $" + limit + ".");
    review.stops.add("A preparer must report the gifts to a noncitizen spouse.");
  }
}

/*
 * DECISION (2026-12-28, by the author, giftTax-1): Who Must File says
 * "each spouse must file" for joint property. Section 6019(1) excepts each
 * excluded transfer. Apply the threshold to each owner's actual half.
 */
export function sharesFor(data: GiftInput, owner: Owner, review: Review) {
  const shares = data.gifts.flatMap((gift, i) =>
    gift.owner === owner || gift.owner === "community" || gift.owner === "joint"
      ? transfer(data, gift, i, review)
      : [],
  );
  spouseGifts(data, shares, review);
  return shares;
}
