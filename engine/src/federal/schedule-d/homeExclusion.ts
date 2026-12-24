/*
 * The exclusion of gain on the sale of a main home (26 U.S.C. 121; Pub. 523),
 * from the seller's answers (facts/kinds/realEstateSale.ts MainHomeExclusion).
 *
 * The simple rule: "Generally, if you meet the following two tests, you can
 * exclude up to $250,000 of gain. If both you and your spouse meet these tests
 * and you file a joint return, you can exclude up to $500,000 of gain (but
 * only one spouse needs to meet the ownership requirement in Test 1)"
 * (irs-1040sd-inst-2025::sec::sale-of-your-home::b01; test-1::b01, test-2::b01).
 * The gain from depreciation after May 6, 1997 is never excluded
 * (usc-26-2025::sec::s121::d-6). A partial exclusion, a surviving spouse and
 * nonqualified use follow Pub. 523 Worksheets 1 and 3. Every case the answers
 * cannot settle is a named gap, never a guess.
 */

import type {
  MainHomeExclusion,
  NonqualifiedUsePeriod,
  PartialExclusionPeriods,
} from "../../facts/index.js";
import { atLeast, atMost, sum } from "../../money.js";
import { daysBetween } from "../8824/lines.js";

const MAXIMUM_EXCLUSION = 250000;

/* The months of owning, of living there and between two sales that give the whole maximum. */
const FULL_MONTHS = 24;

/* Nonqualified use before 2009 does not count (usc-26-2025::sec::s121::b-5-C). */
const NONQUALIFIED_USE_START = "2009-01-01";

/* The dates of the sale, YYYY-MM-DD; an inherited home has no date acquired. */
export interface HomeHeld {
  acquired: string | undefined;
  sold: string;
}

/* How much of the gain is excluded, why the engine cannot figure it, or what the answers lack. */
export type HomeExclusion =
  | { kind: "excluded"; amount: number }
  | { kind: "gap"; reason: string }
  | { kind: "waits"; reason: string };

const excluded = (amount: number): HomeExclusion => ({ kind: "excluded", amount });
const gap = (reason: string): HomeExclusion => ({ kind: "gap", reason });
const waits = (reason: string): HomeExclusion => ({ kind: "waits", reason });

const GAPS = {
  separatePart:
    "A part of the property outside the living area was used for business or rental, so the gain and the basis split between the home and that part (Form 4797), which the engine does not figure.",
  sellerFinanced:
    "The seller financed the sale, so the gain that is not excluded is an installment sale on Form 6252, which the engine does not take from a home sale.",
  vacantLand:
    "The sale includes vacant land or a remainder interest, which have special rules for the exclusion (Pub. 523) that the engine does not figure.",
  likeKind:
    "The home came in a like-kind exchange in the 5 years before the sale, and the engine does not figure the basis and gain of such a home (Pub. 544).",
  expatriate:
    "The seller is subject to the expatriate tax, which takes away the exclusion and has its own rules (section 877A) that the engine does not figure.",
} as const;

/* What an answer that is missing, or that another answer contradicts, asks. */
const ASKS = {
  spouse:
    "The gain is more than the taxpayer alone can exclude, and the spouse's answers are missing: whether the spouse lived in the home for 2 of the 5 years, and whether the spouse excluded the gain on another home in the 2 years before.",
  lateSpouse:
    "The gain is more than $250,000 and the spouse died in the 2 years before the sale: whether the couple met the requirements just before the death is missing.",
  claimsPartial:
    "A requirement for the exclusion is not met, and the gain is more than the others exclude: whether the main reason for the sale was a change of workplace, health or an unforeseeable event is missing.",
  periods: (person: string) =>
    `A partial exclusion is claimed, and the months the ${person} owned the home and lived there are missing.`,
  sinceLastSale: (person: string) =>
    `The ${person} excluded the gain on another home in the 2 years before, and the months since that sale are missing.`,
  fullPeriods: (person: string) =>
    `The ${person} does not meet a requirement, but each of their periods is 24 months or more: one of the two answers is wrong.`,
  nonqualifiedTimes:
    "The home was not the main home for a time after 2008, and the dates of that time are missing.",
  ownedFrom:
    "The home was a gift or inherited and was not the main home for a time after 2008, so the date the seller or the spouse became an owner is missing.",
  ownedFromDates:
    "The date the seller or the spouse became an owner is not between the date acquired and the date of the sale.",
  neverMainHome:
    "The times it was not the main home cover every day it was owned, so it was never the main home in that time: one of the answers is wrong.",
} as const;

/* $250,000 for one person who meets the ownership, residence and look-back requirements. */
const personLimit = (owned: boolean, lived: boolean, excludedBefore: boolean): number =>
  owned && lived && !excludedBefore ? MAXIMUM_EXCLUSION : 0;

/* One person on the return: their limit, undefined while their answers are missing. */
interface Person {
  person: "taxpayer" | "spouse";
  excludedBefore: boolean | undefined;
  limit: number | undefined;
}

/*
 * Each person's own limit. On a joint return, section 121(b)(2): $500,000 when
 * either spouse meets the ownership requirement and both meet the use and
 * look-back requirements; otherwise "the sum of the limitations ... to which
 * each spouse would be entitled if such spouses had not been married", each
 * treated as owning the home while either did (usc-26-2025::sec::s121::b-2).
 * Both cases are the sum of the two spouses' limits.
 */
function peopleOf(answers: MainHomeExclusion, joint: boolean): Person[] {
  const yours = answers.excludedGainOnAnotherHomeWithinTwoYears;
  const taxpayer: Person = {
    person: "taxpayer",
    excludedBefore: yours,
    limit: personLimit(answers.ownershipTestMet, answers.useTestMet, yours),
  };
  if (!joint) return [taxpayer];
  const lived = answers.spouseUseTestMet;
  const theirs = answers.spouseExcludedGainOnAnotherHomeWithinTwoYears;
  const limit =
    lived === undefined || theirs === undefined
      ? undefined
      : personLimit(answers.ownershipTestMet, lived, theirs);
  return [taxpayer, { person: "spouse", excludedBefore: theirs, limit }];
}

const meetsTests = ({ limit }: Person): boolean => limit === MAXIMUM_EXCLUSION;

/*
 * The months a person counts as an owner for a partial exclusion. On a joint
 * return "each spouse shall be treated as owning the property during the period
 * that either spouse owned the property" (usc-26-2025::sec::s121::b-2), so the
 * longer of the two counts; 24 when the ownership requirement is met.
 */
function monthsOwned(answers: MainHomeExclusion, own: number, joint: boolean): number {
  if (answers.ownershipTestMet) return FULL_MONTHS;
  const { taxpayer, spouse } = answers.partialExclusion ?? {};
  return joint ? atLeast(taxpayer?.monthsOwned ?? 0, spouse?.monthsOwned ?? 0) : own;
}

/*
 * The reduced limit of a person who does not meet a test: $250,000 times the
 * shortest of their periods over 24 months (irs-pub-523-2025::sec::basis-adjustments-details-and::b02,
 * b03; cfr-26-2025::sec::s1.121-3::g-1). A sentence while a period is missing,
 * or when each is 24 months or more, which a person who fails a test cannot have.
 */
function partialLimit(
  { person, excludedBefore }: Person,
  answers: MainHomeExclusion,
  joint: boolean,
): number | string {
  const periods: PartialExclusionPeriods | undefined = answers.partialExclusion?.[person];
  if (periods === undefined) return ASKS.periods(person);
  const since = periods.monthsSinceLastExcludedSale;
  if (excludedBefore === true && since === undefined) return ASKS.sinceLastSale(person);
  const owned = monthsOwned(answers, periods.monthsOwned, joint);
  const months = Math.min(owned, periods.monthsLived, since ?? FULL_MONTHS);
  if (months >= FULL_MONTHS) return ASKS.fullPeriods(person);
  return (MAXIMUM_EXCLUSION * months) / FULL_MONTHS;
}

/*
 * The limit on this gain: each person's own, a partial one for a person who
 * does not meet a test and claims it, or $500,000 for a surviving spouse whose
 * couple met the tests just before the death (usc-26-2025::sec::s121::b-4).
 * A sentence while an answer that could raise a limit below the gain is missing.
 */
function exclusionLimit(answers: MainHomeExclusion, gain: number, joint: boolean): number | string {
  const people = peopleOf(answers, joint);
  const known = sum(...people.map(({ limit }) => limit));
  if (gain <= known) return known;
  if (people.some(({ limit }) => limit === undefined)) return ASKS.spouse;
  if (people.every(meetsTests)) {
    if (joint || answers.survivingSpouseWithinTwoYears !== true) return known;
    if (answers.lateSpouseMetTests === undefined) return ASKS.lateSpouse;
    return answers.lateSpouseMetTests ? 2 * MAXIMUM_EXCLUSION : known;
  }
  if (answers.claimsPartialExclusion !== true) {
    return answers.claimsPartialExclusion === undefined ? ASKS.claimsPartial : known;
  }
  const limits = people.map((each) =>
    meetsTests(each) ? MAXIMUM_EXCLUSION : partialLimit(each, answers, joint),
  );
  const total = sum(...limits.filter((limit) => typeof limit === "number"));
  const missing = limits.find((limit) => typeof limit === "string");
  return gain > total && missing !== undefined ? missing : total;
}

/*
 * The first day the seller or the spouse owned the home: the date acquired,
 * except for a gift, which holds the giver's date, and an inherited home, which
 * holds none (MainHomeExclusion.ownedFrom). A sentence while it is not known.
 */
function firstDayOwned(
  { ownedFrom, gift }: MainHomeExclusion,
  { acquired, sold }: HomeHeld,
): { from: string } | { waits: string } {
  const from = ownedFrom ?? (gift === true ? undefined : acquired);
  if (from === undefined) return { waits: ASKS.ownedFrom };
  const fits = from < sold && (acquired === undefined || acquired <= from);
  return fits ? { from } : { waits: ASKS.ownedFromDates };
}

/*
 * The part of the time the home was owned that is nonqualified use, "nonuse
 * days" over "number of days owned" (irs-pub-523-2025::sec::recapturing-depreciation::b06).
 *
 * DECISION (2026-12-23, by the author, schedule-d-5): the engine counts days.
 * Text A, Worksheet 3: "Enter the total number of days after 2008 and before
 * the date of sale that neither you nor your spouse ... used the entire home as
 * a main residence" (::b06). Text B, the Finley example: "Finley allocates 40%
 * (2/5, or 2 years out of 5) of the remaining $300,000 gain, or $120,000"
 * (irs-pub-523-2025::sec::business-or-rental-use-of-home::b03). The worksheet's
 * own lines say days, which give $120,033 (731 of 1,827).
 */
function nonqualifiedShare(times: NonqualifiedUsePeriod[], owned: string, sold: string): number {
  let days = 0;
  let counted = owned < NONQUALIFIED_USE_START ? NONQUALIFIED_USE_START : owned;
  for (const time of [...times].sort((one, other) => one.from.localeCompare(other.from))) {
    const from = time.from < counted ? counted : time.from;
    const to = time.to > sold ? sold : time.to;
    if (from < to) {
      days += daysBetween(from, to);
      counted = to;
    }
  }
  return days === 0 ? 0 : days / daysBetween(owned, sold);
}

/*
 * The people whose limit the sale uses, and whether each says they excluded no
 * gain on another home in the 2 years before (realEstateSales.ts checks it
 * against the other sales of the year).
 */
export function peopleWhoExclude(
  answers: MainHomeExclusion,
  joint: boolean,
): Array<{ person: string; saysNoOther: boolean }> {
  return peopleOf(answers, joint)
    .filter((each) => meetsTests(each) || answers.claimsPartialExclusion === true)
    .map(({ person, excludedBefore }) => ({ person, saysNoOther: excludedBefore === false }));
}

/* The cases that end the exclusion's question before the tests: a gap, or no exclusion. */
function settledBeforeTests(answers: MainHomeExclusion): HomeExclusion | undefined {
  if (answers.vacantLandOrRemainderInterest === true) return gap(GAPS.vacantLand);
  // "This section shall not apply to any sale or exchange with respect to which the taxpayer elects not to have this section apply" (usc-26-2025::sec::s121::f).
  if (answers.electsToReportGain === true) return excluded(0);
  if (answers.acquiredInLikeKindExchangeWithinFiveYears === true) return gap(GAPS.likeKind);
  if (answers.subjectToExpatriateTax === true) return gap(GAPS.expatriate);
  return undefined;
}

/* The nonqualified part of the gain, 0 with no such use, or the sentence for what is missing. */
function shareOf(answers: MainHomeExclusion, held: HomeHeld): number | string {
  if (!answers.nonqualifiedUseAfter2008) return 0;
  const owned = firstDayOwned(answers, held);
  if ("waits" in owned) return owned.waits;
  const times = answers.nonqualifiedUse ?? [];
  if (times.length === 0) return ASKS.nonqualifiedTimes;
  const share = nonqualifiedShare(times, owned.from, held.sold);
  // A time after the last day it was the main home is not nonqualified use (usc-26-2025::sec::s121::b-5-C), so not every day owned can be.
  return share < 1 ? share : ASKS.neverMainHome;
}

/*
 * The exclusion of a gain above 0 by the tests: the gain that is not from
 * depreciation or allocated to nonqualified use (Worksheet 3, sections A to C),
 * up to the limit. "gain shall be allocated ... without regard to any gain to
 * which subsection (d)(6) applies" (usc-26-2025::sec::s121::b-5-D).
 */
function byTheTests(
  answers: MainHomeExclusion,
  gain: number,
  joint: boolean,
  held: HomeHeld,
): HomeExclusion {
  const netGain = atLeast(0, gain - answers.depreciationAfterMay1997);
  const share = shareOf(answers, held);
  const eligible = netGain * (typeof share === "number" ? 1 - share : 1);
  const limit = exclusionLimit(answers, eligible, joint);
  if (typeof limit === "string") return waits(limit);
  if (limit === 0 || eligible === 0) return excluded(0);
  return typeof share === "string" ? waits(share) : excluded(atMost(limit, eligible));
}

/*
 * The excluded gain of a sale with this gain. "Any gain you can't exclude is
 * taxable" (sale-of-your-home::b01). An answer is asked only when it can change
 * the amount: the spouse's tests and a partial exclusion only when the gain is
 * more than the tests already met exclude
 * (irs-pub-523-2025::sec::eligibility-step-6-final-determination-of::b01).
 */
export function homeExclusion(
  answers: MainHomeExclusion,
  gain: number,
  joint: boolean,
  held: HomeHeld,
): HomeExclusion {
  if (answers.businessOrRentalPartOutsideLivingArea === true) return gap(GAPS.separatePart);
  if (gain <= 0) return excluded(0);
  const exclusion = settledBeforeTests(answers) ?? byTheTests(answers, gain, joint, held);
  // "You may be able to report any nonexcludable gain on an installment basis" (irs-pub-523-2025::sec::reporting-gain-or-loss-on-your-home::b04).
  if (answers.sellerFinanced === true && exclusion.kind === "excluded" && exclusion.amount < gain) {
    return gap(GAPS.sellerFinanced);
  }
  return exclusion;
}

/*
 * California: "The two-year period in Section 121(a) ... shall be reduced by
 * the period of the taxpayer's service, not to exceed 18 months, in the Peace
 * Corps" (ca-rtc-2025::sec::s17152::a). A seller who served and did not meet a
 * federal test may exclude more on the California return; the engine does not
 * figure it. Otherwise California follows section 121 (ftb-pub-1001-2025::sec::capital-gains-or-losses::b03).
 */
export function californiaHomeGap(
  answers: MainHomeExclusion,
  gain: number,
  joint: boolean,
  excludedGain: number,
): string | undefined {
  if (answers.peaceCorpsServiceWithinFiveYears !== true) return undefined;
  if (gain - answers.depreciationAfterMay1997 - excludedGain <= 0) return undefined;
  if (peopleOf(answers, joint).every(meetsTests)) return undefined;
  return "The seller served in the Peace Corps in the 5 years before the home sale and did not meet a federal test; California shortens the 2-year period by up to 18 months of service (R&TC 17152(a)), and the engine does not figure the California exclusion.";
}
