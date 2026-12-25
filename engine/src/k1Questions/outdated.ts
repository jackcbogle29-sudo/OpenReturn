/*
 * The answers that a K-1 leaves out of date. An amended K-1 comes with other
 * California amounts, and a total over all K-1s was given for the ones that were
 * there. Such an answer says what it counts of a K-1 (rule.ts CountedAnswer): when
 * that is not what it was, for a K-1 that is new, changed or off the return, the
 * answer is taken back and its question comes again. Any other answer stays.
 */

import {
  BUSINESS_INTEREST_LIMIT_KEY,
  CA_DISREGARDED_ENTITY_CREDIT_KEYS,
  CA_MISC_DEDUCTION_KEYS,
  caCaliforniaAmountKey,
  caPassiveCarryoverOf,
  caScheduleCaAdditionKey,
  correctBasisKeyOf,
  GENERAL_BUSINESS_CREDIT_KEYS,
  getSelfEmployedHealthPlanFacts,
  isAtRiskFactKey,
  isCaPassiveCarryoverKey,
  isCorrectBasisKey,
  isForeignPartnershipFactKey,
  isInconsistentTreatmentFactKey,
  isK1FactKey,
  isK1HoldingFactKey,
  isOtherStateTaxFactKey,
  isOwnersSaleKey,
  isPropertyDistributionFactKey,
  isStockBasisFactKey,
  isTradeFact,
  k1EntityIdOf,
  makeAtRiskFactKey,
  makeCaPassiveCarryoverKey,
  makeCaPteElectiveCreditFactKey,
  makeK1BiodieselCreditKey,
  makeK1LowIncomeHousingRecaptureFactKey,
  makeK1RentalTradeOrBusinessKey,
  makeStockBasisFactKey,
  makeTaxNotCreditableKey,
  type BusinessInterestLimitFactValue,
  type OtherStateTaxFactValue,
} from "../facts/index.js";
import { passThroughEntitiesOnReturn } from "../federal/passThrough/items.js";
import { BUSINESS_GAIN_RULES } from "./businessGainRules.js";
import {
  CALIFORNIA_AMT_RULES,
  CALIFORNIA_K1_ANSWERS,
  CALIFORNIA_SALE_BASIS_RULE,
} from "./californiaRules.js";
import { businessIncome, RETURN_RULES, taxableShare } from "./returnRules.js";
import { itemsOfType, type CountedAnswer, type HeldK1, type K1Facts } from "./rule.js";

/*
 * California's part of the tax-exempt interest on every other form (Schedule CA
 * line 2 column C). Interest from other states can also count in column E
 * when received while a resident (ca-540nr-sched-ca-inst-2025::sec::line-2-taxable-interest::b03
 * and ::line-2-taxable-interest-2::b01).
 */
const TAX_EXEMPT_INTEREST: CountedAnswer = {
  keys: () => [caScheduleCaAdditionKey("2b"), caCaliforniaAmountKey("2b")],
  counts: itemsOfType("tax_exempt_interest"),
};

/*
 * The regular tax with and without each LLC's income is figured on the
 * whole California return (ca-rtc-2025::sec::s17039::g-2). Another K-1's
 * income can change the difference, even with the same credit.
 */
const LLC_TAX: CountedAnswer = {
  keys: () => [CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome],
  counts: (k1) => [
    ...taxableShare(k1),
    ...TAX_EXEMPT_INTEREST.counts(k1),
    k1.californiaPassiveLoss,
    k1.holding.californiaScheduleEAdjustment,
    k1.holding.californiaInterestAdjustment,
    k1.holding.californiaTaxExemptInterestAdjustment,
    k1.holding.californiaDividendAdjustment,
    k1.holding.californiaCapitalGain,
    k1.holding.californiaCapitalLossCarryover,
    k1.holding.californiaSection1231Gain,
  ],
};

/*
 * The owner's own return to another state, one fact for each state: income of every
 * K-1 can be on it. What a K-1 can have changed in it goes; with the state alone,
 * Schedule S waits for the amounts. The tax that an entity paid is on its holding.
 */
const OTHER_STATE_AMOUNTS = [
  "items",
  "taxPaid",
  "otherStateAdjustedGrossIncome",
] as const satisfies ReadonlyArray<keyof OtherStateTaxFactValue>;
const OTHER_STATE_TAX: CountedAnswer = {
  keys: (_k1, facts) => facts.map(({ key }) => key).filter(isOtherStateTaxFactKey),
  fields: OTHER_STATE_AMOUNTS,
  counts: businessIncome,
};

/* The plan names the partnership that it was set up under by the K-1's key. */
const HEALTH_PLAN: CountedAnswer = {
  keys: ({ entity }, facts) =>
    getSelfEmployedHealthPlanFacts(facts)
      .filter(({ value }) => value.establishedUnder?.factKey === entity.key)
      .map(({ key }) => key),
  counts: (k1) => [k1.entity.key, ...itemsOfType("medical_insurance")(k1)],
};

const ANSWERS: ReadonlyArray<CountedAnswer> = [
  ...CALIFORNIA_K1_ANSWERS,
  TAX_EXEMPT_INTEREST,
  LLC_TAX,
  OTHER_STATE_TAX,
  HEALTH_PLAN,
  // The investments skill asks for both totals, including the owner's own amounts.
  {
    keys: () => [CA_MISC_DEDUCTION_KEYS.investmentFees],
    counts: itemsOfType("nondeductible_portfolio_deduction"),
  },
  { keys: () => ["state_local_tax.allocable_to_investment_income"], counts: taxableShare },
  ...[
    ...RETURN_RULES,
    ...BUSINESS_GAIN_RULES,
    CALIFORNIA_SALE_BASIS_RULE,
    ...CALIFORNIA_AMT_RULES,
  ].flatMap(({ counted }) => counted ?? []),
];

export interface TakenBackK1Answer {
  category: string;
  key: string;
  /* Null, or the fact without the fields that are out of date. */
  value: unknown;
  /* What is taken back: the key, or each of its fields as `<key>.<field>`. */
  answers: string[];
}

const withoutNulls = (facts: K1Facts) => facts.filter(({ value }) => value !== null);

/* The ledger and Cade can change the same inputs without re-reading a K-1. */
export function changesK1Input({ key, category }: { key: string; category: string }): boolean {
  return (
    isK1FactKey(key) ||
    isK1HoldingFactKey(key) ||
    isStockBasisFactKey(key) ||
    isAtRiskFactKey(key) ||
    isInconsistentTreatmentFactKey(key) ||
    isPropertyDistributionFactKey(key) ||
    isCaPassiveCarryoverKey(key) ||
    isTradeFact({ key, category }) ||
    isCorrectBasisKey(key) ||
    (category === "capital_gains" && key.endsWith(".reported_basis"))
  );
}

/* By holding: a K-1 that was read as the wrong form keeps it under the right one. */
const k1sIn = (facts: K1Facts): Map<string, HeldK1> =>
  new Map(
    passThroughEntitiesOnReturn(facts, true).entities.map((entity) => [
      entity.holdingKey,
      {
        entity,
        holding: entity.holding ?? {},
        californiaPassiveLoss: caPassiveCarryoverOf(facts, entity.key),
      },
    ]),
  );

/*
 * Facts tied to this paper by key cannot belong to a later K-1 with the same
 * id. Forms 8865, 7217 and 8082 store the key inside the fact instead.
 */
function answersOf(key: string, facts: K1Facts): string[] {
  const id = k1EntityIdOf(key) ?? key;
  const linked = facts.filter(
    (row) =>
      (isForeignPartnershipFactKey(row.key) ||
        isPropertyDistributionFactKey(row.key) ||
        isInconsistentTreatmentFactKey(row.key)) &&
      (row.value as { k1Key?: string } | undefined)?.k1Key === key,
  );
  const parts = linked.filter((row) => isForeignPartnershipFactKey(row.key));
  return [
    makeStockBasisFactKey(key),
    makeAtRiskFactKey(key),
    makeCaPassiveCarryoverKey(key),
    GENERAL_BUSINESS_CREDIT_KEYS.k1Research(key),
    makeK1BiodieselCreditKey(key),
    makeTaxNotCreditableKey(key),
    makeK1RentalTradeOrBusinessKey(id),
    makeCaPteElectiveCreditFactKey(id),
    makeK1LowIncomeHousingRecaptureFactKey(id, "section_42j5"),
    makeK1LowIncomeHousingRecaptureFactKey(id, "other"),
    ...linked.map((row) => row.key),
    ...facts
      .filter((row) => parts.some((part) => row.key.startsWith(`${part.key}.`)))
      .map((row) => row.key),
  ];
}

/*
 * Form 8990 lists each partnership inside one answer. Keep the other partnerships
 * and any answers about the rest of the business interest limit.
 */
function withoutDepartedPartners(
  fact: K1Facts[number],
  removed: Set<string>,
  taken?: TakenBackK1Answer,
): TakenBackK1Answer | undefined {
  if (fact.key !== BUSINESS_INTEREST_LIMIT_KEY || removed.size === 0 || taken?.value === null)
    return taken;
  const value = (taken?.value ?? fact.value) as BusinessInterestLimitFactValue;
  const parts = value.partnershipCarryforwards;
  if (!Array.isArray(parts)) return taken;
  const kept = parts.filter((part) => !removed.has(part?.k1Key));
  if (kept.length === parts.length) return taken;
  return {
    key: fact.key,
    category: fact.category,
    value: { ...value, partnershipCarryforwards: kept },
    answers: [...(taken?.answers ?? []), `${fact.key}.partnershipCarryforwards`],
  };
}

function reopenCreditShares(
  previous: Iterable<HeldK1>,
  recorded: K1Facts,
  outdated: Map<string, Set<string> | "all">,
  removed: Set<string>,
  joint: boolean,
  changingStatus: boolean,
) {
  /*
   * A spouse filing separately may take all, half or none of the credit
   * (ca-3804cr-inst-2025::sec::e-limitations::b01). Keep the entity on
   * FTB 3804-CR with the amount pending, even if its K-1 comes off.
   * Never infer a share from the name on the paper.
   */
  for (const { entity, holding } of previous) {
    const excluded = !joint && holding.owner === "spouse" && removed.has(entity.key);
    if (!changingStatus && !excluded) continue;
    const credit = makeCaPteElectiveCreditFactKey(k1EntityIdOf(entity.key) ?? entity.key);
    const answer = recorded.find((row) => row.key === credit)?.value;
    if (!answer || typeof answer !== "object") continue;
    if (!joint && "credit" in answer && answer.credit === 0) continue;
    outdated.set(credit, new Set(["credit"]));
  }
}

/* The facts that take back what `after` holds and a change from `before` made out of date. A null is no fact. */
export function outdatedK1Answers(
  before: K1Facts,
  after: K1Facts,
  { joint, wasJoint, separate }: { joint: boolean; wasJoint?: boolean; separate?: boolean },
): TakenBackK1Answer[] {
  const recorded = withoutNulls(after);
  const [was, is] = [k1sIn(withoutNulls(before)), k1sIn(recorded)];
  const removed = new Set<string>();
  const changingStatus = wasJoint !== undefined && wasJoint !== joint;
  /* By fact key: the fields that are out of date, or all of it. */
  const outdated = new Map<string, Set<string> | "all">();
  /*
   * A new rate schedule can change both regular-tax calculations even
   * when the taxpayer keeps the same K-1 and income.
   */
  if (changingStatus && (was.size > 0 || is.size > 0)) {
    outdated.set(CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome, "all");
  }
  for (const key of new Set([...was.keys(), ...is.keys()])) {
    const [previous, current] = [was.get(key), is.get(key)];
    /*
     * A status change excludes the spouse's K-1 before anyone removes its
     * paper. When only today's status is known, still count a departing paper.
     */
    const countedBefore = wasJoint ?? (joint || !current);
    const old = !countedBefore && previous?.holding.owner === "spouse" ? undefined : previous;
    const now = !joint && current?.holding.owner === "spouse" ? undefined : current;
    if (old && old.entity.key !== now?.entity.key) {
      removed.add(old.entity.key);
      for (const answer of answersOf(old.entity.key, recorded)) outdated.set(answer, "all");
      if (!current) outdated.set(key, "all");
    }
    /* Unlinking also takes back a correction made before a spouse was excluded. */
    const retained = old ? now : current;
    for (const sale of previous?.holding.dispositionSaleKeys ?? []) {
      if (retained?.holding.dispositionSaleKeys?.includes(sale)) continue;
      outdated.set(correctBasisKeyOf(sale), "all");
      if (isOwnersSaleKey(sale)) outdated.set(sale, "all");
    }
    for (const answer of ANSWERS) {
      const counted = (k1: HeldK1 | undefined) => JSON.stringify(k1 ? answer.counts(k1) : []);
      if (counted(old) === counted(now)) continue;
      for (const factKey of [old, now].flatMap((k1) => (k1 ? answer.keys(k1, recorded) : []))) {
        const fields = outdated.get(factKey) ?? new Set();
        if (answer.fields === undefined || fields === "all") outdated.set(factKey, "all");
        else outdated.set(factKey, new Set([...fields, ...answer.fields]));
      }
    }
  }
  if (separate)
    reopenCreditShares(was.values(), recorded, outdated, removed, joint, changingStatus);
  return recorded.flatMap(
    (fact) =>
      withoutDepartedPartners(fact, removed, withoutOutdated(fact, outdated.get(fact.key))) ?? [],
  );
}

function withoutOutdated(
  { category, key, value }: K1Facts[number],
  outdated: Set<string> | "all" | undefined,
): TakenBackK1Answer | undefined {
  if (outdated === undefined) return undefined;
  if (outdated === "all") return { category, key, value: null, answers: [key] };
  const [gone, kept] = [true, false].map((isOutdated) =>
    Object.entries(value as object).filter(
      ([field, answer]) => answer !== undefined && outdated.has(field) === isOutdated,
    ),
  );
  if (gone.length === 0) return undefined;
  const answers = gone.map(([field]) => `${key}.${field}`);
  return { category, key, value: Object.fromEntries(kept), answers };
}
