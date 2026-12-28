import { giftInput, limits, type GiftInput, type Owner, type Share } from "./input.js";
import { key, recipientTotals, sharesFor, total, type Review } from "./shares.js";

/*
 * DECISION (2026-12-28, by the author, giftTax-2): Schedule A says "you need not
 * enter" gifts up to the exclusion. Line B lists the $19,000 fifth anyway when
 * filing for another gift. Follow the example for this specific reporting rule.
 */
function fifths(data: GiftInput, owner: Owner, review: Review): Share[] {
  const elections = data[owner]?.prior529;
  if (!elections) return [];
  const seen = new Set<string>();
  return elections.flatMap(({ child, year, elected, filed }) => {
    const id = year + ":" + key(child);
    /*
     * DECISION (2026-12-28, by the author, giftTax-5): §529(c)(2)(B) says
     * "such aggregate amount". Line B and proposed §1.529-5(b)(2) say
     * "five times" the annual exclusion. The preamble permits reliance:
     * https://www.govinfo.gov/content/pkg/FR-1998-08-24/html/98-22465.htm
     */
    const annual = limits[year as keyof typeof limits]?.annual;
    if (
      !annual ||
      year >= data.year ||
      year < data.year - 4 ||
      seen.has(id) ||
      elected > 5 * annual
    ) {
      review.questions.add(
        "Check the year and elected amount of the active 529 choice for " + child + ".",
      );
      return [];
    }
    seen.add(id);
    if (filed === undefined)
      review.questions.add(
        "Was the 529 choice for " + child + " made on a filed " + year + " Form 709?",
      );
    else if (!filed)
      review.stops.add(
        "Resolve the original " +
          year +
          " contribution first. Without an election on that return, the whole gift counted then.",
      );
    else
      return [
        { to: child, amount: elected / 5, date: String(data.year), kind: "fifth", source: -1 },
      ];
    return [];
  });
}

function overLimit(shares: Share[], annual: number) {
  return new Set(
    shares.filter((share) => total(shares, share.to) > annual).map((share) => key(share.to)),
  );
}

/*
 * Rev. Proc. 2026-25 §§4.02, 5–6. The safe harbor is per donor for the year.
 * DECISION (2026-12-28, by the author, giftTax-3): "total gifts" in §4.02(3)
 * includes a fifth deemed given this year under §529(c)(2)(B). Counting it
 * avoids assigning a second annual exclusion to the same child.
 */
function accounts(data: GiftInput, owner: Owner, all: Share[], review: Review) {
  const trump = all.filter((share) => share.kind === "Trump account");
  if (!trump.length) return;
  const donor = data[owner];
  if (donor?.trumpTax)
    review.stops.add("A preparer must handle gift or GST tax due on these contributions.");
  const fail =
    review.reasons.size > 0 ||
    donor?.otherReturn ||
    donor?.trumpTax ||
    donor?.history?.includes("already filed for this year") ||
    trump.some((share) => total(all, share.to) > limits[data.year].annual);
  if (fail) {
    for (const share of trump) {
      const skip = data.gifts[share.source]!.skip;
      if (skip === undefined)
        review.questions.add("Is " + share.to + " a skip person for this giver?");
      else if (skip)
        review.stops.add("A preparer must handle a Trump account gift to a skip person.");
    }
    review.reasons.add(
      "All this giver's Trump account contributions must be reported as future interests.",
    );
  } else if (donor?.trumpTax === undefined || donor.otherReturn === undefined)
    review.questions.add(
      "Do contributions leave any gift or GST tax after credits and exemptions? Is another gift return required or being filed for the year?",
    );
}

/*
 * DECISION (2026-12-28, by the author, giftTax-4): The instructions say
 * "the only gifts" and 25.6019-1(f) requires reporting despite a deduction.
 * IRC 6019(3) exempts each qualifying outright charity transfer separately.
 * Include every charity on an otherwise required return.
 */
function listed(shares: Share[], over: Set<string>, annual: number) {
  // Rev. Proc. 2026-25 §6 says to report "all 2026 gifts" when the safe harbor fails.
  const reportAll = shares.some((share) => share.kind === "Trump account");
  const used = new Map<string, number>();
  return shares
    .filter(
      (share) =>
        reportAll ||
        over.has(key(share.to)) ||
        ["fifth", "charity", "future interest", "Trump account"].includes(share.kind),
    )
    .map((share) => {
      const id = key(share.to);
      const before = used.get(id) ?? 0;
      const future = share.kind === "Trump account" || share.kind === "future interest";
      const exclusion = future ? 0 : Math.min(annual - before, share.amount);
      used.set(id, before + exclusion);
      return { ...share, exclusion };
    });
}

function filingFacts(data: GiftInput, owner: Owner, review: Review) {
  const person = data[owner];
  if (!person?.history)
    review.questions.add(
      "Check earlier filings, unused exclusion from a deceased spouse, tax due, GST elections and a return already filed for this year.",
    );
  for (const issue of person?.history ?? [])
    review.stops.add("A preparer must check: " + issue + ".");
}

function assess(data: GiftInput, owner: Owner) {
  const review: Review = { questions: new Set(), reasons: new Set(), stops: new Set() };
  const person = data[owner];
  const annual = limits[data.year].annual;
  const gifts = [...sharesFor(data, owner, review), ...fifths(data, owner, review)];
  const shares = gifts.filter((share) => share.kind !== "spouse");
  if (gifts.length) {
    if (!person?.status)
      review.questions.add("Is the giver a living US citizen or gift-tax resident?");
    else if (person.status !== "US")
      review.stops.add(
        "Check the filing rules and deadline with a preparer: " + person.status + ".",
      );
  }
  const ordinary = shares.filter(
    (share) => !["charity", "future interest", "Trump account"].includes(share.kind),
  );
  const over = overLimit(ordinary, annual);
  for (const name of over) review.reasons.add("Gifts to " + name + " exceed $" + annual + ".");
  accounts(data, owner, shares, review);
  if (
    !person?.prior529 &&
    (review.reasons.size || shares.some((share) => share.kind !== "charity"))
  )
    review.questions.add(
      "Does a prior 529 election still run for a recipient? If filing, check all recipients from the previous four years.",
    );
  const known = review.reasons.size > 0 && person?.status === "US";
  const required = known ? true : review.stops.size || review.questions.size ? null : false;
  if (required && !review.questions.size) filingFacts(data, owner, review);
  if (required && data.year === 2025)
    review.stops.add("Use the 2025 Form 709. This app does not prepare it.");
  if (required === false)
    review.reasons.add("No transfer requires a federal gift return for this giver.");
  return {
    owner,
    required,
    dueDate: required ? String(data.year + 1) + "-04-15" : null,
    reasons: [...review.reasons],
    questions: [...review.questions],
    stops: [...review.stops],
    totals: recipientTotals(gifts),
    maySplit: ordinary.some((share) => {
      const gift = data.gifts[share.source];
      return gift?.owner === owner && gift.marriedThen !== false && over.has(key(share.to));
    }),
    rows: required ? listed(shares, over, annual) : [],
  };
}

export function checkGifts(input: GiftInput) {
  const data = giftInput.parse(input);
  const answers = [assess(data, "giver")];
  if (data.household !== "single") answers.push(assess(data, "partner"));
  else if (data.gifts.some((gift) => gift.owner !== "giver") || data.partner) {
    answers[0]!.questions.push("Whose money was given? Check the household and ownership.");
    if (!answers[0]!.required) answers[0]!.required = null;
  }
  considerSplitting(data, answers);
  return {
    answers,
    notice:
      "Federal gifts only. State gift taxes were not checked. A stop holds back both returns. Have a preparer finish them.",
  };
}

function considerSplitting(data: GiftInput, answers: ReturnType<typeof assess>[]) {
  const shared = data.gifts.some((gift) => gift.owner === "community" || gift.owner === "joint");
  /*
   * §2513(a), Form 709 Part III lines 4–5 and 7. Ask even for part-year
   * marriages. A non-giver's status at the time of the gift may still need
   * checking, and a deceased spouse's executor may consent.
   */
  const canSplit =
    (data.household === "married" || data.household === "changed") &&
    answers.every(({ owner, totals }) => {
      const person = data[owner];
      if (person?.history?.includes("already filed for this year")) return false;
      if (person?.status === "US") return true;
      return (
        data.split === undefined &&
        !totals.length &&
        (person?.status === undefined || person.status === "died")
      );
    });
  const inactive = answers.find((answer) => !answer.totals.length);
  for (const answer of answers) {
    answer.maySplit &&= canSplit;
    if (!data.split || !answer.totals.length) continue;
    if (!data.giver.history || !data.partner?.history)
      answer.questions.push("Has either spouse already filed a return for the year?");
    if (inactive) {
      const status = data[inactive.owner]?.status;
      if (!status)
        answer.questions.push(
          "For splitting, is the other spouse a living US citizen or gift-tax resident?",
        );
      else if (status !== "US") {
        answer.stops.push(
          "A preparer must review gift splitting because of the other spouse's status (" +
            status +
            ").",
        );
        continue;
      }
    }
    answer.stops.push(
      data.household !== "married"
        ? "Review the marriage dates with a preparer before splitting."
        : shared
          ? "A preparer must check splitting with community or jointly held property."
          : data.giver.prior529?.length || data.partner?.prior529?.length
            ? "A preparer must check splitting with a running 529 fifth."
            : "These answers are before gift splitting. A preparer must review both spouses and consent.",
    );
  }
}
