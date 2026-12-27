/*
 * Who files Form 540NR. Form 540's resolver reads it too: a return that files
 * Form 540NR does not file Form 540 (ca-540nr-booklet-2025::sec::which-form-to-use::b01:
 * "Use Form 540NR if either you or your spouse/RDP were a nonresident or
 * part-year resident in taxable year 2025"). This file imports no form, so
 * that resolver can read it.
 */

import {
  CA_COMPETES_KEYS,
  CA_HISTORIC_REHAB_KEYS,
  CA_PAYMENT_KEYS,
  CA_RESIDENCY,
  CA_RESIDENCY_DECISION_KEY,
  CA_RETURN_AMOUNT_KEYS,
  getCaApportioningBusinessFacts,
  getGamblingWinningsFacts,
  getNonemployeeCompensationFacts,
  getPaymentTransactionsFacts,
  isBusinessFactKey,
  isBusinessPropertySaleFactKey,
  isDividendFactKey,
  isFarmFactKey,
  isFarmRentalFactKey,
  isForm1099SFactKey,
  isGovernmentPaymentsFactKey,
  isInstallmentSaleFactKey,
  isInterestFactKey,
  isK1FactKey,
  isLikeKindExchangeFactKey,
  isMiscIncomeFactKey,
  isRealEstateSaleFactKey,
  isRentalFactKey,
  isRetirementDistributionFactKey,
  isW2FactKey,
  K1_CATEGORY,
  readCaCaliforniaAmounts,
} from "../../../facts/index.js";
import type { MustFileResolution } from "../../../filingInfo.js";
import { factsInCategory, resolveMustFile, type ResolverInputs } from "../../../resolverInputs.js";

export const MUST_FILE_540NR_KEY = "decisions.scope.must_file_540nr";
const FORM_540_KEY = "decisions.scope.must_file_ca_540";

type Boxes = Record<string, unknown>;

/*
 * A state box that names California: "CA", or "CA" and the payer's state ID
 * ("CA 123-4567-8", "CA/123456789"), the rule lines 12 and 81 read the same
 * boxes by (resolveInfo.ts, state/ca/540/withholding.ts).
 */
const CALIFORNIA = "CA";
const namesCalifornia = (state: unknown) =>
  typeof state === "string" && state.trim().toUpperCase().startsWith(CALIFORNIA);
const aboveZero = (amount: unknown) => typeof amount === "number" && amount > 0;

/* An information return's state box, and its California income and California tax withheld boxes. */
interface StateBoxes {
  state: string;
  amounts: string[];
  checkWhenBlank?: boolean;
}

/* A California W-2 with neither amount filled in needs a check. A stated 0 is an answer. */
function needsStateCheck(form: Boxes, boxes: StateBoxes): boolean {
  if (!namesCalifornia(form[boxes.state])) return false;
  const amounts = boxes.amounts.map((box) => form[box]);
  return (
    amounts.some(aboveZero) ||
    (boxes.checkWhenBlank === true &&
      amounts.every((value) => value == null || (typeof value === "string" && !value.trim())))
  );
}

const valuesOf = (rows: ReadonlyArray<{ value: unknown }>) => rows.map((row) => row.value as Boxes);
const keyed = (inputs: ResolverInputs, category: string, isKey: (key: string) => boolean) =>
  valuesOf(factsInCategory(inputs, category).filter((row) => isKey(row.key)));

/*
 * The forms with a state box, and the boxes that hold California income or
 * California tax withheld: W-2 boxes 15 to 17, W-2G 13 to 15,
 * 1099-DIV 14 and 16, 1099-G 10a and 11, 1099-INT 15 and
 * 17, 1099-MISC 16 to 18, 1099-K 6 and 8, 1099-NEC 5 to 7, 1099-R 14 to 16
 * (the forms' state boxes, as state/ca/540/withholding.ts reads them).
 */
function californiaForms(inputs: ResolverInputs): Array<[Boxes[], StateBoxes]> {
  return [
    [
      keyed(inputs, "wages", isW2FactKey),
      { state: "box15", amounts: ["box16", "box17"], checkWhenBlank: true },
    ],
    [keyed(inputs, "investment_income", isDividendFactKey), { state: "box14", amounts: ["box16"] }],
    [keyed(inputs, "other", isGovernmentPaymentsFactKey), { state: "box10a", amounts: ["box11"] }],
    [
      getGamblingWinningsFacts(inputs.facts) as unknown as Boxes[],
      { state: "box13", amounts: ["box14", "box15"] },
    ],
    [keyed(inputs, "investment_income", isInterestFactKey), { state: "box15", amounts: ["box17"] }],
    [keyed(inputs, "other", isMiscIncomeFactKey), { state: "box17", amounts: ["box18", "box16"] }],
    [valuesOf(getPaymentTransactionsFacts(inputs.facts)), { state: "box6", amounts: ["box8"] }],
    [
      valuesOf(getNonemployeeCompensationFacts(inputs.facts)),
      { state: "box6", amounts: ["box7", "box5"] },
    ],
    [
      keyed(inputs, "retirement", isRetirementDistributionFactKey),
      { state: "box15", amounts: ["box16", "box14"] },
    ],
  ];
}

const CALIFORNIA_SALES_FIELDS = [
  "shippedFromOutsideToCalifornia",
  "shippedFromWithinToCalifornia",
  "shippedFromCaliforniaToUsGovernment",
  "shippedFromCaliforniaToUntaxedState",
  "servicesCalifornia",
  "intangiblesCalifornia",
  "rentalLeasingCalifornia",
  "otherReceiptsCalifornia",
  "partnershipCalifornia",
] as const;

const EVERYWHERE_SALES_FIELDS = [
  "tangibleEverywhere",
  "otherReceiptsEverywhere",
  "partnershipEverywhere",
] as const;

const OWNED_PROPERTY_FIELDS = [
  "inventory",
  "buildings",
  "machineryAndEquipment",
  "furnitureAndFixtures",
  "land",
  "otherTangible",
] as const;

const isRecord = (value: unknown): value is Boxes => typeof value === "object" && value !== null;

function hasPropertyIn(property: Boxes, column: "california" | "everywhere"): boolean {
  const rent = property.rentedNetAnnualRent;
  if (isRecord(rent) && aboveZero(rent[column])) return true;
  return OWNED_PROPERTY_FIELDS.some((name) => {
    const row = property[name];
    return (
      isRecord(row) &&
      isRecord(row[column]) &&
      (aboveZero(row[column].beginning) || aboveZero(row[column].end))
    );
  });
}

/*
 * A nonresident's apportioning business (ca_schedule_r.business.*) has
 * California-source income in sight when it states positive California
 * receipts, positive California property/payroll with positive business income
 * under the three-factor formula, or unstated amounts (ca-100-sched-r-inst-2025::sec::b-individuals::b01,
 * R&TC 17951(a)). Kept pure of form imports so Form 540 can read mustFile.ts.
 */
function apportioningBusinessHasCaliforniaIncome(value: unknown): boolean {
  if (!isRecord(value)) return true;
  if (typeof value.businessIncome !== "number" || !Number.isFinite(value.businessIncome)) {
    return true;
  }
  if (typeof value.qualifiedBusinessActivity !== "boolean") return true;
  if (!isRecord(value.sales)) return true;
  const sales = value.sales;
  if (CALIFORNIA_SALES_FIELDS.some((field) => aboveZero(sales[field]))) return true;
  const hasEverywhereSales = EVERYWHERE_SALES_FIELDS.some((field) => aboveZero(sales[field]));
  if (!value.qualifiedBusinessActivity) return !hasEverywhereSales;
  if (!isRecord(value.property) || !isRecord(value.payroll)) return true;
  if (aboveZero(value.payroll.california) || hasPropertyIn(value.property, "california")) {
    return value.businessIncome > 0;
  }
  const hasAnyFactor =
    hasEverywhereSales ||
    aboveZero(value.payroll.everywhere) ||
    hasPropertyIn(value.property, "everywhere");
  return !hasAnyFactor;
}

/*
 * A nonresident has California-source income in sight when a stated
 * California amount is above 0, an apportioning business has California
 * receipts/income (or unstated amounts), or a W-2 or an information return
 * names California with California income or California tax withheld: "If you
 * are a nonresident of California and received income in 2025 with sources in
 * California, go to Step 1" (ca-540nr-booklet-2025::sec::do-i-have-to-file::b01).
 * The forms and businesses matter because column E is asked only once Form 540NR files.
 */
function hasCaliforniaIncome(inputs: ResolverInputs): boolean {
  const stated = Object.values(readCaCaliforniaAmounts(inputs.facts)).some(aboveZero);
  const apportioning = getCaApportioningBusinessFacts(inputs.facts).some(({ value }) =>
    apportioningBusinessHasCaliforniaIncome(value),
  );
  return (
    stated ||
    apportioning ||
    californiaForms(inputs).some(([forms, boxes]) =>
      forms.some((form) => needsStateCheck(form, boxes)),
    )
  );
}

/*
 * 2025 Form 540NR booklet, lines 82 and 83: "California Estimated Tax and
 * Other Payments" and "Withholding (Form 592-B and/or Form 593)". A payment
 * warrants a filing check even without a stated California income amount.
 */
const paymentKeys = [
  ...Object.values(CA_PAYMENT_KEYS),
  CA_RETURN_AMOUNT_KEYS.withholding592B,
  CA_RETURN_AMOUNT_KEYS.withholding593,
];

/* Form 4797 identifies buildings, land and farmland by kind. Never read a place from a description. */
function businessRealEstate(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.kind === "section_1250" || value.kind === "land" || value.kind === "section_1252")
  );
}

/*
 * FTB, Part-year resident and nonresident: "Rent from real property located
 * in California" and "Income from a California business, trade or profession".
 * Only the property's or business's own state counts. An old Form 540 no
 * settles an unknown location but cannot rule out a known California source.
 */
function propertyOrBusinessNeedsReview(inputs: ResolverInputs): boolean {
  const askIfUnknown = inputs.decisionByKey.get(FORM_540_KEY) !== false;
  return inputs.facts.some(({ category, key, value }) => {
    if (
      (category === "rental" && isRentalFactKey(key)) ||
      (category === "self_employment" && isBusinessFactKey(key))
    ) {
      const address = isRecord(value) ? value.address : undefined;
      const state = isRecord(address) ? address.state : undefined;
      if (typeof state !== "string" || !state.trim()) return askIfUnknown;
      const location = state.trim().toUpperCase();
      return location === CALIFORNIA || location === "CALIFORNIA";
    }
    if (!askIfUnknown) return false;
    return (
      (category === K1_CATEGORY && isK1FactKey(key)) ||
      (category === "self_employment" && isFarmFactKey(key)) ||
      (category === "rental" && isFarmRentalFactKey(key)) ||
      (category === "capital_gains" &&
        (isRealEstateSaleFactKey(key) || isInstallmentSaleFactKey(key))) ||
      (category === "other" &&
        (isForm1099SFactKey(key) ||
          isLikeKindExchangeFactKey(key) ||
          (isBusinessPropertySaleFactKey(key) && businessRealEstate(value))))
    );
  });
}

/* A stated amount above 0, or one not stated yet. */
const notZero = (amount: unknown) => typeof amount !== "number" || amount > 0;

/*
 * "If you have a tax liability for 2025 or owe any of the following taxes for
 * 2025, you must file Form 540NR ... Recapture taxes"
 * (ca-540nr-booklet-2025::sec::other-situations-when-you-must-file::b01): the
 * recapture of FTB 3835 (line 7, the credit allowed before) and of FTB 3531
 * (line 10b, the recaptured credit used before), both on Form 540NR line 73.
 */
function owesCreditRecapture(inputs: ResolverInputs): boolean {
  const rehab = inputs.factByKey.get(CA_HISTORIC_REHAB_KEYS.recapture) as Boxes | undefined;
  const competes = inputs.factByKey.get(CA_COMPETES_KEYS.recapture) as Boxes | undefined;
  return (
    (rehab !== undefined && notZero(rehab.creditAllowed)) ||
    (competes !== undefined && notZero(competes.previouslyUsed))
  );
}

/*
 * The explicit decision decides. Without it, a part-year resident, or a
 * nonresident with a California filing signal, is asked: the filing requirement
 * compares gross income and AGI from all sources under California law with the
 * booklet's charts (ca-540nr-booklet-2025::sec::do-i-have-to-file::b01, Steps 1
 * to 4), amounts the resolver cannot see, so Cade decides it. Anyone else does
 * not file: the engine does not test residency, and a nonresident with no
 * California-source income and no recapture has nothing for California to tax
 * (::how-nonresidents-and-part-year-residents-are-taxed::b01).
 */
export function form540NRMustFile(inputs: ResolverInputs): MustFileResolution {
  const explicit = inputs.decisionByKey.get(MUST_FILE_540NR_KEY);
  const residency = inputs.decisionByKey.get(CA_RESIDENCY_DECISION_KEY);
  const derivation = (rule: string) => ({
    decidedBy: "engine" as const,
    rule,
    triggeredByFactKeys: [],
    triggeredByDecisionKeys: [MUST_FILE_540NR_KEY, CA_RESIDENCY_DECISION_KEY],
  });
  if (typeof explicit === "boolean") {
    return {
      decisionKey: MUST_FILE_540NR_KEY,
      value: explicit,
      derivation: derivation(`explicit decision: ${MUST_FILE_540NR_KEY} = ${explicit}`),
    };
  }
  const asks =
    residency === CA_RESIDENCY.partYear ||
    (residency === CA_RESIDENCY.nonresident &&
      (inputs.decisionByKey.get(FORM_540_KEY) === true ||
        paymentKeys.some((key) => aboveZero(inputs.factByKey.get(key))) ||
        hasCaliforniaIncome(inputs) ||
        owesCreditRecapture(inputs) ||
        propertyOrBusinessNeedsReview(inputs)));
  if (asks) return { decisionKey: MUST_FILE_540NR_KEY, value: undefined, derivation: undefined };
  return {
    decisionKey: MUST_FILE_540NR_KEY,
    value: false,
    derivation: derivation(
      `no decision, and the residency (${String(residency ?? "not stated")}) is not a part-year resident's or a nonresident's with a conflicting filing answer, a California amount, a credit recapture or a source to check`,
    ),
  };
}

/* Form 540NR files on this return. */
export const files540NR = (inputs: ResolverInputs): boolean =>
  form540NRMustFile(inputs).value === true;

/*
 * Form 540 2EZ is filed "instead of" Form 540: a return whose decision chooses
 * it does not file Form 540 (state/ca/540-2ez/mustFile.ts, which cannot be
 * imported here: it reads files540NR).
 */
const FORM_540_2EZ_KEY = "decisions.scope.must_file_540_2ez";

function form540TwoEZInstead(): MustFileResolution {
  return {
    decisionKey: FORM_540_KEY,
    value: false,
    derivation: {
      decidedBy: "engine",
      rule: "Form 540 2EZ files instead: the return chose the short resident return",
      triggeredByFactKeys: [],
      triggeredByDecisionKeys: [FORM_540_2EZ_KEY],
    },
  };
}

/*
 * Form 540's own must-file: its explicit decision, except on a return that
 * files Form 540NR, which does not file Form 540 (which-form-to-use::b01), or
 * Form 540 2EZ. A nonresident never needs a resident filing decision, even
 * while the decision about Form 540NR is pending.
 */
export function form540MustFile(inputs: ResolverInputs): MustFileResolution {
  if (inputs.decisionByKey.get(CA_RESIDENCY_DECISION_KEY) === CA_RESIDENCY.nonresident) {
    return {
      decisionKey: FORM_540_KEY,
      value: false,
      derivation: {
        decidedBy: "engine",
        rule: "A nonresident uses Form 540NR if a California return is required.",
        triggeredByFactKeys: [],
        triggeredByDecisionKeys: [CA_RESIDENCY_DECISION_KEY],
      },
    };
  }
  if (!files540NR(inputs)) {
    if (inputs.decisionByKey.get(FORM_540_2EZ_KEY) === true) return form540TwoEZInstead();
    return resolveMustFile(inputs.decisionByKey, { explicitKey: FORM_540_KEY });
  }
  return {
    decisionKey: FORM_540_KEY,
    value: false,
    derivation: {
      decidedBy: "engine",
      rule: "Form 540NR files instead: a part-year resident or a nonresident files Form 540NR, not Form 540",
      triggeredByFactKeys: [],
      triggeredByDecisionKeys: [MUST_FILE_540NR_KEY, CA_RESIDENCY_DECISION_KEY],
    },
  };
}
