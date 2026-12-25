/*
 * The owner's part in the entity: whose K-1 it is, whether they work in the
 * business, and the answers the passive activity rules need. No K-1 prints
 * them; they go on the holding (facts/kinds/k1Holding.ts).
 */

import { BUSINESS_LOSS_LIMIT_KEYS } from "../facts/index.js";
import { businessIsPassive, type K1CarriedPassiveLosses } from "../facts/kinds/k1Holding.js";
import { k1CreditLineOf } from "../federal/3800/k1Credits.js";
import { activityTypeOf } from "../federal/passThrough/activityType.js";
import { saleGainOf } from "../federal/passThrough/disposal.js";
import { RENTAL_TYPES, type ItemType } from "../federal/passThrough/itemTypes.js";
import { carriedInterestInformation } from "../federal/passThrough/openFacts.js";
import { hasCapitalGain } from "../federal/passThrough/otherFormIncome.js";
import {
  activeParticipationAsked,
  isSaleOfUnknownActivity,
  isUnplacedOnForm8582,
  soldActivityType,
} from "../federal/passThrough/passiveActivity.js";
import { needsBusinessForCarry } from "../federal/passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../federal/passThrough/publiclyTraded.js";
import { sum } from "../money.js";
import {
  entityWord,
  has,
  hasActivity,
  holdingKeyOf,
  isPartner,
  isTrust,
  ofHolding,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

/*
 * The amounts that a fund which trades for its owners' account reports, and an
 * operating business seldom does: section 1256 contracts, a statement item in
 * the "other" box, interest on money borrowed to invest, and a section 475 gain.
 */
const PARTNERSHIP_TRADER_SIGNS = ["11 C", "11 ZZ", "13 H", "20 AK"];
const TRADER_SIGNS: Readonly<Record<string, ReadonlyArray<string>>> = {
  "1065": PARTNERSHIP_TRADER_SIGNS,
  "8865": PARTNERSHIP_TRADER_SIGNS,
  "1120-S": ["10 C", "10 ZZ", "12 H"],
};
const CAPITAL_GAINS: ReadonlyArray<ItemType> = [
  "net_short_term_capital_gain",
  "net_long_term_capital_gain",
];

const businessIncomeOf = ({ entity: { items } }: K1Case) =>
  sum(
    ...items.map(({ type, amount }) => (type === "ordinary_business_income" ? amount : undefined)),
  );

/*
 * Whether the K-1 may be a trading fund's: one of the signs, or a partnership's
 * business loss next to capital gains, as a trader without a section 475 election
 * reports its expenses and trades. With a section 475 election box 1 can
 * be the only sign. Trading income counts even for an active owner above
 * the NIIT threshold (section 1411(c)(2)(B)). Form 461 also counts a
 * trader's gains unless the owner has stated the business gain already.
 */
function mayBeTrader(k1: K1Case): boolean {
  const signs = TRADER_SIGNS[k1.entity.form] ?? [];
  if (k1.entity.items.some(({ box, code }) => signs.includes(`${box} ${code ?? ""}`))) return true;
  const income = businessIncomeOf(k1);
  if (
    k1.files("form-461") &&
    k1.valueOf(BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain) === undefined &&
    hasCapitalGain(k1.entity)
  )
    return true;
  if (k1.holding.materiallyParticipated === true && income > 0 && k1.k1MayOweNiit) return true;
  if (!isPartner(k1) || income === 0) return false;
  if (income < 0 && has(k1, ...CAPITAL_GAINS)) return true;
  return (
    k1.holding.materiallyParticipated === false &&
    !isPubliclyTraded(k1.entity) &&
    has(k1, "interest", "ordinary_dividends", ...CAPITAL_GAINS) &&
    (income < 0 || k1.limits.passiveLosses === true || k1.files("form-4952"))
  );
}

/* The statement calls a line trading: the engine waits until the owner's answer agrees (openFacts.ts). */
const callsItTrading = (k1: K1Case) =>
  k1.entity.items.some(({ kind, fromPriorYear }) => kind === "trading" && fromPriorYear !== true);

const TRADER =
  'Does the K-1\'s statement, a footnote or the fund\'s letter say that the fund is a trader in securities or commodities? It may say "trading activities" or "section 475". If it says nothing like that, the answer is no.';

const credits = (k1: K1Case) =>
  k1.entity.items
    .filter((item) => item.type === "business_credit")
    .map((item) => k1CreditLineOf(item.detail));

const isLimitedPartner = ({ entity: { k1 } }: K1Case) =>
  k1.form === "1065" && k1.partnerType === "limited";

/*
 * The gain or loss on the sale decides something, and no K-1 box says what it is from
 * (passiveActivity.ts): a passive loss on Form 8582, or on FTB 3801 alone, or what Form
 * 8960 taxes of it.
 */
const SALE_FORMS = ["form-8960", "form-3801"];
const saleUnplaced = (k1: K1Case) => {
  const { entity, limits } = k1;
  const onForm8582 = limits.passiveLosses === true && isUnplacedOnForm8582(entity, entity.items);
  return (
    onForm8582 ||
    (isSaleOfUnknownActivity(entity, entity.items) && k1.formWaits(SALE_FORMS, holdingKeyOf(k1)))
  );
};

/* An amount from one of these activities this year, or the sale that the owner gives one of them. */
const hasResult = (k1: K1Case, ...types: ReadonlyArray<ItemType>) => {
  const sold = saleUnplaced(k1) ? soldActivityType(k1.entity) : undefined;
  return hasActivity(k1, ...types) || (sold !== undefined && types.includes(sold));
};

/*
 * A capital gain of a business's own property is free of the net investment income tax
 * for an owner who works there (businessGainRules.ts), and a K-1 of a
 * business that is sold can have that gain alone. Item G alone cannot rule out work in the business.
 */
const gainMayBeFreeOfNiit = (k1: K1Case) =>
  k1.files("form-8960") &&
  hasCapitalGain(k1.entity) &&
  k1.holding.tradesFinancialInstruments !== true;

/* The participation answer decides something: the business, a loss held back, a credit, a trading fund's interest, or the tax on a gain. */
const participationMatters = (k1: K1Case) =>
  !isTrust(k1) &&
  (hasResult(k1, "ordinary_business_income") ||
    needsBusinessForCarry(k1.entity) ||
    credits(k1).some((credit) => credit.rental !== true) ||
    (k1.holding.tradesFinancialInstruments === true &&
      has(k1, "investment_interest_expense", "trading_income")) ||
    gainMayBeFreeOfNiit(k1));

/*
 * Tests 1 to 6 (irs-1065k1-inst-2025::sec::passive-activity-limitations::b05, ::b06);
 * a limited partner has tests 1, 5 and 6 (::b06), and a spouse's work counts (::b07).
 * Test 7, all the facts and circumstances, is a judgment for a CPA.
 */
const PARTICIPATION =
  "Did you do real work in this business in 2025? Any one of these is a yes: (1) more than 500 hours; (2) nearly all of the work that anybody did; (3) more than 100 hours, and nobody did more; (4) more than 100 hours, and more than 500 over all of your businesses like that; (5) a yes in any 5 of the 10 years before; (6) for a service business such as health, law or consulting, a yes in any 3 earlier years. If you are married, your spouse's hours count too. Time as an investor, such as reading reports, does not count.";
const LIMITED_PARTNER = " If you are a limited partner, only (1), (5) and (6) count.";

const ACTIVE =
  "Do you own at least 10% of this rental real estate, your spouse's part included, and do you help to decide on tenants, rents or repairs?";
/* Item G has one box for a limited partner and for an LLC member who is not a manager (usc-26-2025::sec::s469::i-6 (C) shuts out the first alone). */
const NOT_A_LIMITED_PARTNER =
  " If this is a limited partnership, and not an LLC, and you are a limited partner in it, the answer is no.";

const rentalCredit = (k1: K1Case) => credits(k1).some((credit) => credit.realEstate === true);

/* The rental real estate's passive loss from earlier years; with no split, all of it may be. */
const carriedRentalLoss = ({ holding: { carriedLosses } }: K1Case) =>
  carriedLosses?.passiveByItem === undefined
    ? (carriedLosses?.passive ?? 0)
    : (carriedLosses.passiveByItem.netRentalRealEstateLoss ?? 0);

/* The line of the low-income housing credit on Form 3800 (3800/k1Credits.ts). */
const LOW_INCOME_HOUSING_LINE = "4d";

/*
 * One activity of the K-1 has net income, with the gain on the sale of the
 * interest and after its passive loss from earlier years (recharacterization.ts);
 * a STMT counts as nothing yet. An activity with no amount this year has none.
 */
function hasNetIncome(k1: K1Case, type: ItemType, carried: ActivityLoss): boolean {
  if (!hasResult(k1, type)) return false;
  const items = k1.entity.items.filter((item) => activityTypeOf(item) === type);
  const { carriedLosses } = k1.holding;
  const loss = carriedLosses?.passiveByItem?.[carried] ?? carriedLosses?.passive ?? 0;
  return sum(saleGainOf(k1.holding), ...items.map(({ amount }) => amount)) > loss;
}

type ActivityLoss = keyof K1CarriedPassiveLosses;

const passiveRentalIncome = (k1: K1Case) =>
  hasNetIncome(k1, "net_rental_real_estate_income", "netRentalRealEstateLoss") ||
  hasNetIncome(k1, "other_net_rental_income", "otherNetRentalLoss");
const passiveBusinessIncome = (k1: K1Case) =>
  businessIsPassive(k1.holding) === true &&
  hasNetIncome(k1, "ordinary_business_income", "ordinaryBusinessLoss");
/* A publicly traded partnership's overall gain is not passive, whatever its source. */
const sourceMissing = (k1: K1Case) =>
  !isTrust(k1) && !isPubliclyTraded(k1.entity) && k1.holding.netIncomeSource === undefined;

/* The Form 1065 K-1 has a box for a partner that is a retirement plan (`retirementPlan`), which is easy to miss. */
const orAnIra = (k1: K1Case) =>
  isPartner(k1) ? " If it names an IRA or another retirement account, tell me that." : "";

export const OWNER_RULES: ReadonlyArray<QuestionRule> = [
  ofHolding(
    ["owner"],
    (k1) => k1.joint && k1.holding.owner === undefined,
    (k1) => `Whose K-1 is this, yours or your spouse's? Part II prints the name.${orAnIra(k1)}`,
    { whenStopped: true },
  ),
  ofHolding(
    ["owner"],
    (k1) => !k1.joint && k1.entity.holding === undefined,
    (k1) => `Is this K-1 in your own name? Part II prints it.${orAnIra(k1)}`,
    { whenStopped: true },
  ),
  ofHolding(
    ["tradesFinancialInstruments"],
    (k1) =>
      !isTrust(k1) &&
      k1.holding.tradesFinancialInstruments === undefined &&
      (mayBeTrader(k1) || callsItTrading(k1)),
    TRADER,
    { always: true },
  ),
  ofHolding(
    ["tradesFinancialInstruments"],
    (k1) => !isTrust(k1) && k1.holding.tradesFinancialInstruments === false && callsItTrading(k1),
    `Two answers disagree: a line on this K-1's statement is recorded as trading, and the fund as no trader. ${TRADER} And what does the statement call that line, in its own words?`,
    { always: true },
  ),
  ofHolding(
    ["receivedForServices"],
    (k1) =>
      k1.holding.receivedForServices === undefined &&
      carriedInterestInformation(k1.entity) !== undefined,
    "Did you, or someone in your family, get this interest for work at the fund's manager or in another investment business? If you only put money in, the answer is no.",
  ),
  ofHolding(
    ["soldActivity"],
    (k1) => saleUnplaced(k1) && k1.holding.soldActivity === undefined,
    (k1) =>
      `You sold ${k1.holding.disposedOfEntirely === true ? "this interest" : "a part of this stock"} at a ${saleGainOf(k1.holding) < 0 ? "loss" : "gain"}, and the K-1 shows no business or rental income for 2025. What did ${entityWord(k1)} do: run a business, rent out real estate, rent out something else, or only hold investments such as stocks, bonds or loans? It decides how the sale counts next to losses that are held back, and next to the 3.8% tax on investment income.`,
  ),
  ofHolding(
    ["materiallyParticipated"],
    (k1) => k1.holding.materiallyParticipated === undefined && participationMatters(k1),
    (k1) => (isLimitedPartner(k1) ? PARTICIPATION + LIMITED_PARTNER : PARTICIPATION),
    { always: true },
  ),
  ofHolding(
    ["realEstateProfessional"],
    (k1) =>
      !isTrust(k1) &&
      k1.holding.realEstateProfessional === undefined &&
      (hasResult(k1, ...RENTAL_TYPES) || rentalCredit(k1)),
    (k1) =>
      `Is real estate the main work of ${k1.joint ? "one of you" : "yours"}? A yes needs all of this for 2025: more than 750 hours in real estate businesses ${k1.joint ? "that person helps" : "you help"} to run, more than half of ${k1.joint ? "that person's" : "your"} working hours, and regular work in what this K-1 rents out. With a full-time job in another field the answer is no.`,
  ),
  ofHolding(
    ["activelyParticipated"],
    (k1) =>
      !isTrust(k1) &&
      k1.holding.activelyParticipated === undefined &&
      k1.holding.realEstateProfessional !== true &&
      (isLimitedPartner(k1)
        ? activeParticipationAsked(k1.entity, k1.limits)
        : hasResult(k1, "net_rental_real_estate_income") ||
          (k1.holding.carriedLosses?.passiveByItem?.netRentalRealEstateLoss ?? 0) > 0 ||
          rentalCredit(k1)),
    (k1) => (isLimitedPartner(k1) ? ACTIVE + NOT_A_LIMITED_PARTNER : ACTIVE),
  ),
  ofHolding(
    ["activelyParticipatedWhenLossArose"],
    (k1) =>
      k1.holding.activelyParticipated === true &&
      k1.holding.activelyParticipatedWhenLossArose === undefined &&
      carriedRentalLoss(k1) > 0,
    "Think of the year in which this rental's held back loss arose. Did you own at least 10% of it then too, and help to decide on tenants, rents or repairs?",
  ),
  ofHolding(
    ["netIncomeSource"],
    (k1) => sourceMissing(k1) && passiveRentalIncome(k1),
    "Is one of these true of what this K-1 rents out? (1) It is rented to a business that you work in. (2) It is mostly land, or other property of which less than 30% of the cost wears out. (3) You helped to build or improve it, and it was sold within 12 months after it was first rented. If none is true, say none.",
  ),
  ofHolding(
    ["netIncomeSource"],
    (k1) => sourceMissing(k1) && !passiveRentalIncome(k1) && passiveBusinessIncome(k1),
    "Is one of these true of this business? (1) You worked in it for more than 100 hours in 2025. (2) Its business is lending money. If neither is true, say none.",
  ),
  ofHolding(
    ["interestAcquiredBefore1990"],
    (k1) =>
      k1.holding.interestAcquiredBefore1990 === undefined &&
      credits(k1).some((credit) => credit.line === LOW_INCOME_HOUSING_LINE),
    (k1) => `Did you buy into this ${isPartner(k1) ? "partnership" : "corporation"} before 1990?`,
  ),
];

/* Nobody has said yet whether the entity trades, or whether the owner works in it, and the answer decides something. */
export const isBusinessUnsettled = (k1: K1Case) =>
  OWNER_RULES.some(
    ({ fields: [field], open }) =>
      (field === "tradesFinancialInstruments" || field === "materiallyParticipated") && open(k1),
  );
