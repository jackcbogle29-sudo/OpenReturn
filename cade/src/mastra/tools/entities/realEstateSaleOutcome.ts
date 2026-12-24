import {
  evaluateScenario,
  pendingInputs,
  realEstateSaleWaits,
  type EvaluatedScenario,
  type ScenarioInputs,
} from "@openreturn/engine";
import { makeBusinessPropertySaleFactKey, makeRentalFactKey } from "@openreturn/engine/facts";
import { salesOnReturn } from "./realEstateSaleIdentity";

/* What the return says about its real estate sales once a sale is recorded. */

/*
 * Why lines of the forms that file cannot be figured. A line the return counts as
 * nothing is no reason. Form 8582 repeats Form 4797's reason with its name in front.
 */
function gapReasons({ forms }: EvaluatedScenario): string[] {
  const results = [...forms.values()]
    .filter(({ mustFile }) => mustFile.ok && mustFile.value)
    .flatMap(({ fields }) => fields.map(({ result }) => result));
  return results.flatMap((result) =>
    !result.ok && result.unsupported && !result.assumedNone
      ? [result.reason.replace(/^Form 4797: /, "")]
      : [],
  );
}

/* The rentals that say they were sold and that no sale names: the engine asks business_property_sale.<propertyId>. */
function rentalsWithNoSale(scenario: EvaluatedScenario): string[] {
  const pending = new Set(pendingInputs(scenario).pendingFacts);
  const prefix = makeRentalFactKey("");
  return scenario.facts
    .filter(({ key }) => key.startsWith(prefix))
    .map(({ key }) => key.slice(prefix.length))
    .filter((propertyId) => pending.has(makeBusinessPropertySaleFactKey(propertyId)));
}

/* The rentals kept with losses of earlier years, when the sale says that a spouse died in 2025 (engine rentals/lateOwner.ts). */
const rentalsOfLateOwner = ({ filingInfo }: EvaluatedScenario): string[] =>
  [...(filingInfo.lateOwnerRentals?.asks ?? [])].map((key) =>
    key.slice(makeRentalFactKey("").length),
  );

export interface SaleOutcome {
  stillNeeded: string[];
  needsCpa: string[];
}

/* Schedule A files with its deductions, or the choice is not made yet. */
function canItemize({ filingInfo }: EvaluatedScenario): boolean {
  if (filingInfo.increasedStandardDeduction === true) return false;
  return filingInfo.mustFile?.["schedule-a"]?.value !== false;
}

/*
 * What the sales still wait for, and what a CPA must finish because of them: the
 * gaps that the return does not have without the sales and the rentals they
 * sold. A sale that waits makes gaps of its own on Form 4797 and FTB 3801, so
 * while a recorded sale waits no gap is told: the call that ends the wait does.
 */
export function saleOutcome(inputs: ScenarioInputs): SaleOutcome {
  const withSales = evaluateScenario(inputs);
  const saleKeys = new Set(salesOnReturn(inputs.facts).map(({ key }) => key));
  const rentalKeys = inputs.facts
    .filter(({ key }) => saleKeys.has(key))
    .map(({ value }) => makeRentalFactKey((value as { rentalId?: string }).rentalId ?? ""));
  const facts = inputs.facts.filter(({ key }) => !saleKeys.has(key) && !rentalKeys.includes(key));
  const isJoint = withSales.filingInfo.filingStatus === "married_filing_jointly";
  const waits = realEstateSaleWaits(withSales.facts, isJoint, canItemize(withSales));
  const isFigured = !waits.some(({ key }) => saleKeys.has(key));
  const otherGaps = new Set(isFigured ? gapReasons(evaluateScenario({ ...inputs, facts })) : []);
  const gaps = isFigured ? [...new Set(gapReasons(withSales))] : [];
  return {
    stillNeeded: [
      ...waits.map(({ key, reason }) => `${key}: ${reason}`),
      ...rentalsWithNoSale(withSales).map(
        (propertyId) =>
          `The rental ${propertyId} says that it was sold, and no sale names it: record its sale with rentalId ${propertyId}, or, when it was no rental when sold, record the rental again with disposedOfEntirely false.`,
      ),
      ...rentalsOfLateOwner(withSales).map(
        (propertyId) =>
          `The rental ${propertyId} has losses that were not allowed in earlier years, and a spouse died in 2025: ask whether that spouse owned any part of it, and record the rental again with ownerDiedThisYear.`,
      ),
    ],
    needsCpa: gaps.filter((reason) => !otherGaps.has(reason)),
  };
}
