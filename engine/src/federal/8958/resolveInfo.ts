import {
  CA_FILING_STATUS_KEY,
  COMMUNITY_PROPERTY_KEYS,
  COMMUNITY_PROPERTY_PAY_KEYS,
  FEDERAL_RETURN_KEYS,
  getCommunityPropertyItemFacts,
  getEstimatedTaxPaymentFacts,
  OTHER_INCOME_KEYS,
  SPOUSE_KEYS,
  type CommunityPropertyItemFact,
} from "../../facts/index.js";
import { atLeast, roundDollars, sum } from "../../money.js";
import {
  filingStatusOf,
  missingInputs,
  num,
  resolveMustFile,
  sumW2Box,
  text,
  type ResolverInputs,
} from "../../resolverInputs.js";
import type { FilingStatus } from "../../values.js";
import { resolveRetirementSlots } from "../1040/retirementSlots.js";
import { line1aWaits, w2WagesForLine1a } from "../1040/wageLines.js";
import { resolve2106Info } from "../2106/resolveInfo.js";
import { hasBenefits } from "../2441/lines.js";
import { resolve2441Info } from "../2441/resolveInfo.js";
import { resolve3903Info } from "../3903/resolveInfo.js";
import { separateReturnTips } from "../4137/resolveInfo.js";
import { resolve8839Info } from "../8839/resolveInfo.js";
import { resolve8919Info } from "../8919/resolveInfo.js";
import type { Form8958FilingInfo } from "./filingInfo.js";
import { form8958Table, itemsThatWait, type ContextState } from "./form.js";
import {
  COMMUNITY_PROPERTY_STATES,
  isPriorCpDomicileItem,
  statesFor,
  US_STATES_AND_DC,
  type Relationship,
} from "./lines.js";
import { MUST_FILE_8958_KEY } from "./question.js";
import { form8958Shares, isItemLine, type PayOnFile } from "./shares.js";

const FILING_STATUS_KEY = "decisions.scope.filing_status";

/*
 * The form is for people who "Are subject to community property laws, and File
 * separate federal income tax returns" (irs-8958-form-2025::sec::purpose-of-form::b01).
 * A married person files separately as married filing separately; RDPs "aren't
 * married for federal tax purposes" and file as single or head of household
 * (irs-pub-555-2025::sec::publication-555::b05).
 *
 * A married person can file a separate return as head of household "under rules
 * for married taxpayers living apart", and must still include the spouse's
 * community earnings "in your gross income"
 * (irs-pub-555-2025::sec::credits-taxes-and-payments::b04–b05); a person
 * divorced during the year is taxed on "half the community income for the part
 * of the year before the community ends" (end-of-the-community::b03). Both are
 * spouses: the 1040 lived-apart answers mark the first, the fact
 * marriedDuringYear either. Without marriedDuringYear (and not already marked
 * as a California RDP via filing_status.california), a single or head of
 * household filer waits so Form 8958 asks whether they were married during the
 * year instead of silently defaulting to RDP.
 */
const MARRIED_HOH_KEYS = [
  SPOUSE_KEYS.livedApartAllYear,
  SPOUSE_KEYS.livedApartLastSixMonths,
  SPOUSE_KEYS.legallySeparatedApartAtYearEnd,
];

const CALIFORNIA_RDP_STATUSES: ReadonlySet<unknown> = new Set<FilingStatus>([
  "married_filing_jointly",
  "married_filing_separately",
]);

type RelationshipState =
  { kind: "known"; relationship: Relationship } | { kind: "waits" } | { kind: "not_separate" };

function relationshipOf(
  inputs: ResolverInputs,
  status: FilingStatus | undefined,
): RelationshipState {
  if (status === undefined) return { kind: "waits" };
  if (status === "married_filing_separately") return { kind: "known", relationship: "spouse" };
  if (status !== "single" && status !== "head_of_household") return { kind: "not_separate" };
  const married = inputs.factByKey.get(COMMUNITY_PROPERTY_KEYS.marriedDuringYear);
  if (married === true) return { kind: "known", relationship: "spouse" };
  if (married === false) return { kind: "known", relationship: "registered_domestic_partner" };
  if (
    status === "head_of_household" &&
    MARRIED_HOH_KEYS.some((key) => inputs.factByKey.get(key) === true)
  ) {
    return { kind: "known", relationship: "spouse" };
  }
  if (CALIFORNIA_RDP_STATUSES.has(inputs.factByKey.get(CA_FILING_STATUS_KEY))) {
    return { kind: "known", relationship: "registered_domestic_partner" };
  }
  return { kind: "waits" };
}

const NOT_SEPARATE =
  "Form 8958 is for separate returns (irs-8958-form-2025::sec::purpose-of-form::b01); on a joint return nothing is allocated.";

function isSubjectDomicile(
  items: ReadonlyArray<CommunityPropertyItemFact>,
  relationshipState: RelationshipState,
  domicileState: string | undefined,
): boolean {
  if (relationshipState.kind === "not_separate") return false;
  if (domicileState === undefined) return true;
  // Foreign country or U.S. possession (IRC § 66(d)(3)): keep mustFile = true so contextOf reports a gap.
  if (!US_STATES_AND_DC.has(domicileState)) return true;
  const cpStates =
    relationshipState.kind === "known"
      ? statesFor(relationshipState.relationship)
      : COMMUNITY_PROPERTY_STATES;
  if (cpStates.has(domicileState)) return true;
  // Non-CP U.S. state: subject when an item carries prior-CP-domicile character (e.g., pension or part_community).
  return items.some((item) => isPriorCpDomicileItem(item.value));
}

function contextOf(
  inputs: ResolverInputs,
  relationshipState: RelationshipState,
  domicileState: string | undefined,
): ContextState {
  if (relationshipState.kind === "not_separate") return { gap: NOT_SEPARATE };
  if (relationshipState.kind === "waits") return { waits: true };
  if (domicileState === undefined) return { waits: true };
  const { relationship } = relationshipState;
  if (!US_STATES_AND_DC.has(domicileState)) {
    return {
      gap: `Community property law of ${domicileState} (a foreign country or U.S. possession, 26 U.S.C. § 66(d)(3)) is not modeled by the engine.`,
    };
  }
  const livingApart =
    inputs.factByKey.get(COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules) === true;
  return {
    relationship,
    domicileState,
    livingApartRules: relationship === "spouse" && livingApart,
  };
}

/* The filer's stated 2025 estimated tax payments (Form 1040 line 26's facts). */
const estimatedPaid = (inputs: ResolverInputs) =>
  roundDollars(sum(...getEstimatedTaxPaymentFacts(inputs.facts).map((fact) => fact.value?.amount)));

/*
 * Lines 1e and 1f depend on the very wages being allocated: Form 2441
 * line 26 needs earned income and Form 8839 line 31 needs modified AGI.
 * The resolver cannot take an unknown taxable benefit as zero or ask for
 * a W-2 to cover it (irs-2441-inst-2025::sec::line-26::b01,
 * irs-1040-inst-2025::sec::line-1f::b01).
 */
function benefitGap(inputs: ResolverInputs) {
  const care = resolve2441Info(inputs);
  if (care.mustFile?.["form-2441"]?.value && hasBenefits(care)) {
    return "Form 8958 cannot allocate wages before Form 2441 determines taxable care benefits on Form 1040 line 1e.";
  }
  const adoption = resolve8839Info(inputs);
  if (adoption.mustFile?.["form-8839"]?.value && adoption.adoptionPartIII !== "skipped") {
    return "Form 8958 cannot allocate wages before Form 8839 determines adoption benefits on Form 1040 line 1f.";
  }
  return undefined;
}

/* The same sources as Form 1040 lines 1a–1h (irs-1040-inst-2025::sec::line-1a::b01 through line-1h::b03). */
function wagesOnFile(inputs: ResolverInputs): PayOnFile {
  const onScheduleOne = sum(
    num(inputs, OTHER_INCOME_KEYS.nonqualifiedPensionInW2Box1),
    num(inputs, OTHER_INCOME_KEYS.inmateWagesInW2Box1),
  );
  const box1 = w2WagesForLine1a(inputs);
  const expenses = resolve2106Info(inputs);
  const w2 = sum(
    box1 === undefined ? 0 : box1 - onScheduleOne,
    expenses.form2106Totals?.excessReimbursement,
  );
  const { slots: retirement, line1hWithholding } = resolveRetirementSlots(inputs);
  const move = resolve3903Info(inputs);
  const waits = line1aWaits(inputs) || (expenses.missingInputs?.["form-2106"]?.length ?? 0) > 0;
  const gap =
    expenses.form2106TotalsGap ??
    retirement.line1hGap ??
    move.movingTotalsGap ??
    (retirement.line1hWaits
      ? "Form 8958 cannot allocate wages until the other earned income on Form 1040 line 1h is known."
      : benefitGap(inputs));
  const household = atLeast(0, num(inputs, FEDERAL_RETURN_KEYS.householdEmployeeWages));
  const medicaid = atLeast(0, num(inputs, FEDERAL_RETURN_KEYS.medicaidWaiverPayments));
  const tips = separateReturnTips(inputs);
  const firm = resolve8919Info(inputs);
  const line1g = firm.uncollectedWagesTotal ?? 0;
  const firmPay =
    line1g === 0
      ? 0
      : sum(...(firm.form8919Filers ?? []).flatMap(({ rows }) => rows.map((row) => row.wages)));
  const from1099R = sum(retirement.disabilityPensionWages, retirement.correctiveDistributionWages);
  const line1h = sum(from1099R, retirement.excessDeferralWages, move.movingReimbursementExcess);
  const printed = sum(
    roundDollars(household),
    tips.printed,
    roundDollars(medicaid),
    line1g,
    roundDollars(line1h),
  );
  return {
    w2,
    line1hWithholding,
    waits,
    gap,
    other: { total: sum(household, tips.total, medicaid, firmPay, line1h), printed },
    /*
     * The MAGI bound already includes W-2s, tips and Forms 1099-R. Bring the
     * remaining pay and the rounding on the printed wage lines into that bound.
     */
    additionalWagesForMagi: sum(
      printed - tips.printed - from1099R,
      roundDollars(w2) - w2,
      expenses.form2106Totals?.excessReimbursement,
    ),
  };
}

/*
 * A separate return never reads the spouse's W-2. A zero needs to be
 * stated too, and a yes to other shared income needs the items themselves.
 */
function missingStatements(
  inputs: ResolverInputs,
  items: CommunityPropertyItemFact[],
  context: ContextState,
) {
  const pending = new Set<string>();
  const other = COMMUNITY_PROPERTY_KEYS.spouseOtherSharedIncome;
  let spousePay = "livingApartRules" in context && context.livingApartRules;
  let spouseOther = inputs.factByKey.get(other) === false;
  for (const { key, value } of items) {
    const spouse = value.owner === "spouse";
    if (!isItemLine(value.line) || !Number.isFinite(value.amount)) pending.add(key);
    if (value.line !== "wages") {
      if (spouse) spouseOther = true;
      continue;
    }
    if (spouse) spousePay = true;
    if (spouse && value.amount !== 0 && !Number.isFinite(value.federalWithholding)) {
      pending.add(key);
    }
  }
  if (!spousePay) pending.add(COMMUNITY_PROPERTY_PAY_KEYS.spouse);
  if (!spouseOther) pending.add(other);
  return pending;
}

function checkedPay(
  inputs: ResolverInputs,
  items: CommunityPropertyItemFact[],
  context: ContextState,
  requireAll: boolean,
) {
  const pay =
    requireAll || items.some(({ value }) => value.line === "wages")
      ? {
          wages: { ...wagesOnFile(inputs), requireAll },
          wageWithholding: { w2: sumW2Box(inputs, "box2"), requireAll },
        }
      : {};
  const shares = form8958Shares(items, context, estimatedPaid(inputs), pay);
  /*
   * A wage item does not identify its document. Keep 1099-R box 4 on
   * line 25b (irs-1040-inst-2025::sec::line-25b-form-s-1099::b01).
   */
  if (pay.wages?.line1hWithholding && (requireAll || shares.wageWithholding?.kind === "waits")) {
    shares.wageWithholding = {
      kind: "gap",
      reason:
        "A preparer must divide the Form 1099-R withholding on line 1h pay between the returns on Form 1040 line 25b.",
    };
  }
  const pending = new Set(itemsThatWait(items, context));
  if (requireAll) {
    for (const key of missingStatements(inputs, items, context)) pending.add(key);
    // An incomplete split can otherwise leave a wage-only tax on the return.
    if (pending.size && shares.wages?.kind !== "waits") {
      shares.wages = { kind: "waits", hasSplit: shares.wages?.hasSplit };
    }
  }
  const { wages, wageWithholding } = shares;
  for (const share of [wages, wageWithholding]) {
    if (share?.kind !== "waits") continue;
    for (const key of share.missingItemKeys ?? []) pending.add(key);
  }
  // Credit follows the wages (26 CFR 1.31-1(a)), including a gap or pending answer.
  if (wages?.kind === "waits" || wages?.kind === "gap") shares.wageWithholding = wages;
  return { shares, pending };
}

/*
 * An explicit 8958 decision still wins. Without a yes or no, preserve
 * the existing treatment of returns that already carry individual items.
 */
function filingDecision(
  inputs: ResolverInputs,
  items: CommunityPropertyItemFact[],
  subject: boolean,
  splits: unknown,
) {
  return resolveMustFile(inputs.decisionByKey, {
    explicitKey: MUST_FILE_8958_KEY,
    fallbacks: [
      {
        rule: "the filer says the spouses divide community income",
        value: splits === true,
        triggeredByFactKeys: [COMMUNITY_PROPERTY_KEYS.splitsIncome],
      },
      {
        rule: `fallback: ${items.length} community property item(s) on a separate return subject to community property law`,
        value: splits !== false && items.length > 0 && subject,
        triggeredByFactKeys: items.map((item) => item.key),
      },
    ],
  });
}

/*
 * Who files: a yes, or in the absence of an answer, a separate return
 * with community property items, domiciled in a
 * community property jurisdiction (spouses: the nine states; RDPs: Nevada,
 * Washington and California; foreign countries and U.S. possessions file with
 * a named gap under IRC § 66(d)(3)), or domiciled in a non-CP U.S. state with
 * a CP-earned pension or part-community item. The form files while the domicile
 * or married-during-year answer is not stated yet, and asks for it. The
 * explicit decision still wins.
 */
export function resolve8958Info(inputs: ResolverInputs): Form8958FilingInfo {
  const items = getCommunityPropertyItemFacts(inputs.facts);
  const status = filingStatusOf(inputs);
  const relationshipState = relationshipOf(inputs, status);
  const domicileState = text(inputs, COMMUNITY_PROPERTY_KEYS.domicileState)?.trim().toUpperCase();
  const subject = isSubjectDomicile(items, relationshipState, domicileState);
  const splits =
    status === "married_filing_separately"
      ? inputs.factByKey.get(COMMUNITY_PROPERTY_KEYS.splitsIncome)
      : undefined;
  const mustFile = filingDecision(inputs, items, subject, splits);
  const filed = { mustFile: { "form-8958": mustFile } };
  if (mustFile.value !== true) return filed;
  const context = contextOf(inputs, relationshipState, domicileState);
  const needsMarriedDuringYear =
    relationshipState.kind === "waits" && (status === "single" || status === "head_of_household");
  const marriedDuringYearRaw = inputs.factByKey.get(COMMUNITY_PROPERTY_KEYS.marriedDuringYear);
  const answers: Record<string, unknown> = {
    [FILING_STATUS_KEY]: status,
    [COMMUNITY_PROPERTY_KEYS.domicileState]: domicileState,
    ...(needsMarriedDuringYear
      ? {
          [COMMUNITY_PROPERTY_KEYS.marriedDuringYear]:
            typeof marriedDuringYearRaw === "boolean" ? marriedDuringYearRaw : undefined,
        }
      : {}),
    [SPOUSE_KEYS.firstName]: text(inputs, SPOUSE_KEYS.firstName),
    [SPOUSE_KEYS.lastName]: text(inputs, SPOUSE_KEYS.lastName),
    [SPOUSE_KEYS.ssn]: text(inputs, SPOUSE_KEYS.ssn),
  };
  const { shares, pending } = checkedPay(inputs, items, context, splits === true);
  return {
    ...filed,
    form8958: form8958Table(items, context),
    form8958Shares: shares,
    splitsCommunityIncome: splits === true,
    missingInputs: {
      "form-8958": [...new Set([...missingInputs(answers), ...pending])],
    },
  };
}
