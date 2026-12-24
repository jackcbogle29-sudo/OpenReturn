/*
 * A capital gain that is from a business's own property, such as goodwill: Form 8960
 * line 5b takes it out for an owner who works there, and Form 461 line 3 and FTB 3461
 * line 3 let it make room for business losses. Also what FTB 3461 reads of earlier years.
 */

import { BUSINESS_LOSS_LIMIT_KEYS, CA_BUSINESS_LOSS_LIMIT_KEYS } from "../facts/index.js";
import { hasCapitalGain } from "../federal/passThrough/otherFormIncome.js";
import { formatDollars } from "../money.js";
import { isBusinessUnsettled } from "./ownerRules.js";
import { ofReturn, ofTotal, worksInBusiness } from "./returnRules.js";
import {
  entityWord,
  holdingKeyOf,
  isTrust,
  itemsOfType,
  itemsOnRoute,
  ofHolding,
  type Counts,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

const capitalGains = itemsOfType("net_short_term_capital_gain", "net_long_term_capital_gain");

/* A capital gain of a business the owner works in, a part of which Form 8960 may take out. */
const mayFreeGainOfNiit = (k1: K1Case) =>
  k1.files("form-8960") && !isTrust(k1) && worksInBusiness(k1) && hasCapitalGain(k1.entity);

/*
 * What Form 461 reads of a K-1 while nobody has stated the total (461/businessGain.ts).
 * A stated total wins over all of it, so it goes out of date with any of it.
 */
const businessGains: Counts = (k1) => {
  const gains = itemsOnRoute(
    "schedule_d_line_5",
    "schedule_d_line_12",
    "form_6781_line_1",
    "form_4797_line_2",
  )(k1);
  const { tradesFinancialInstruments = false, businessCapitalGain = 0 } = k1.holding;
  return gains.length === 0 ? [] : [...gains, tradesFinancialInstruments, businessCapitalGain];
};

/* An answer of the K-1's own can still say what its gain is from: it comes before a question about all of them. */
const isGainUnsettled = (k1: K1Case) =>
  hasCapitalGain(k1.entity) &&
  (isBusinessUnsettled(k1) ||
    (mayFreeGainOfNiit(k1) && k1.holding.businessCapitalGain === undefined));

const CALIFORNIA = CA_BUSINESS_LOSS_LIMIT_KEYS;

const californiaGains: Counts = (k1) => {
  const { californiaCapitalGain = 0, californiaSection1231Gain = 0 } = k1.holding;
  const gains = businessGains(k1);
  return gains.length === 0 ? [] : [...gains, californiaCapitalGain, californiaSection1231Gain];
};

const onFederalReturn = ({ businessCapitalGain: gain }: K1Case) =>
  gain === undefined ? "" : ` On the federal return it is $${formatDollars(gain)}.`;

export const BUSINESS_GAIN_RULES: ReadonlyArray<QuestionRule> = [
  /* Form 8960 counts the whole gain while nobody has said (8960/k1OtherFormIncome.ts). */
  ofHolding(
    ["businessCapitalGain"],
    (k1) => mayFreeGainOfNiit(k1) && k1.holding.businessCapitalGain === undefined,
    (k1) =>
      `This K-1 has a capital gain or loss, and you work in this business. A gain on something that the business itself owned or used, such as goodwill, is free of the 3.8% tax on investment income. How much of the gain is that, and not from investments such as stocks? The statement with the K-1 or ${entityWord(k1)} can tell you. Give a loss as a negative amount; 0 if none.`,
    {
      always: true,
      counted: {
        keys: (k1) => [holdingKeyOf(k1)],
        fields: ["businessCapitalGain"],
        counts: capitalGains,
      },
    },
  ),
  /*
   * No fund that trades and no business property has a gain (461/businessGain.ts), so 0
   * and no answer are the same. The question above asks it of an owner who works there.
   */
  ofTotal(
    BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain,
    businessGains,
    "Your business losses are above the yearly limit, and a gain that comes from a business makes room for more of them. Did any of your capital gains or losses of 2025 come from something that a business owned or used, such as goodwill, and not from investments? How much in total, a loss as a negative amount? 0 if none.",
    {
      always: true,
      open: (k1) =>
        k1.files("form-461") &&
        hasCapitalGain(k1.entity) &&
        k1.businessCapitalGain === 0 &&
        !mayFreeGainOfNiit(k1) &&
        k1.valueOf(BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain) === undefined &&
        !k1.onReturn.some((each) => isGainUnsettled({ ...k1, ...each })),
    },
  ),
  /* FTB 3461 waits for the next three, whichever K-1 or business has the loss. */
  {
    ...ofReturn(
      CALIFORNIA.businessCapitalGain,
      () => true,
      (k1) =>
        `California has a yearly limit on business losses too, and it counts your capital gains differently from the federal return. How much of the gain on your California return is from something that a business owned or used, such as goodwill, or from a fund that trades?${onFederalReturn(k1)} Column (d) of the California Schedules K-1 shows the California amounts. Give the total, a loss as a negative amount; 0 if none.`,
    ),
    counted: { keys: () => [CALIFORNIA.businessCapitalGain], counts: californiaGains },
  },
  /* ca-3461-inst-2025::sec::line-14b::b01. */
  ofReturn(
    CALIFORNIA.priorYearCarryover,
    () => true,
    "California carries a business loss above its yearly limit to the next year. Did your 2024 California return have a form FTB 3461 with a loss on line 16, and how much? Give it as a positive amount; 0 if you had no such form or no loss on that line.",
  ),
  /* ca-3461-inst-2025::sec::line-17::b01. */
  ofReturn(
    CALIFORNIA.priorYearAdjustmentsIncluded,
    () => true,
    "California added the business loss that you carry from 2024 back to your income in the year it arose. How much was added back in total, in 2019 to 2024? Schedule CA of each year shows it on the line for the excess business loss, column C. 0 if none.",
  ),
];
