import {
  evaluateScenario,
  pendingInputs,
  realEstateSaleWaits,
  type EvaluatedScenario,
  type ScenarioInputs,
} from "@openreturn/engine";
import { makeBusinessPropertySaleFactKey, makeRentalFactKey } from "@openreturn/engine/facts";

/* What the return says about its real estate sales once a sale is recorded. */

/* Why lines of the forms that file cannot be figured. A line the return counts as nothing is no reason. */
function gapReasons({ forms }: EvaluatedScenario): string[] {
  const results = [...forms.values()]
    .filter(({ mustFile }) => mustFile.ok && mustFile.value)
    .flatMap(({ fields }) => fields.map(({ result }) => result));
  return results.flatMap((result) =>
    !result.ok && result.unsupported && !result.assumedNone ? [result.reason] : [],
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

export interface SaleOutcome {
  stillNeeded: string[];
  needsCpa: string[];
}

/*
 * What the sales still wait for, and what a CPA must finish because of this
 * sale: the gaps that the return does not have without the facts of the sale.
 */
export function saleOutcome(inputs: ScenarioInputs, saleKeys: readonly string[]): SaleOutcome {
  const withSale = evaluateScenario(inputs);
  const facts = inputs.facts.filter(({ key }) => !saleKeys.includes(key));
  const otherGaps = new Set(gapReasons(evaluateScenario({ ...inputs, facts })));
  const isJoint = withSale.filingInfo.filingStatus === "married_filing_jointly";
  return {
    stillNeeded: [
      ...realEstateSaleWaits(withSale.facts, isJoint).map(({ key, reason }) => `${key}: ${reason}`),
      ...rentalsWithNoSale(withSale).map(
        (propertyId) =>
          `The rental ${propertyId} says that it was sold, and no sale names it: record its sale with rentalId ${propertyId}, or, when it was no rental when sold, record the rental again with disposedOfEntirely false.`,
      ),
    ],
    needsCpa: [...new Set(gapReasons(withSale))].filter((reason) => !otherGaps.has(reason)),
  };
}
