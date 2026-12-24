/*
 * The tax paid to each other state, for Schedule S: what the taxpayer's own return
 * there says (facts/kinds/otherStateTax.ts), and what the entities of the K-1s paid
 * for this owner (the holding's otherStateTaxes). "If you have a credit from more
 * than one state, figure the credit separately by completing a separate Schedule S
 * for each state" (ca-540-sched-s-inst-2025::sec::specific-line-instructions::b01):
 * one state is one copy, whoever paid.
 */

import { getOtherStateTaxFacts, type OtherStateTaxFact } from "../../../facts/index.js";
import { passThroughEntitiesOnReturn } from "../../../federal/passThrough/items.js";
import { spousePropertiesOnReturn } from "../../../federal/rentals/passive.js";
import { sum } from "../../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../../resolverInputs.js";
import type { OtherStateCreditInput } from "./filingInfo.js";

/* The entity's part of each state's tax; its item is named as the instructions do, "ABC Partnership ordinary income". */
function paidByEntities(inputs: ResolverInputs): OtherStateTaxFact[] {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  const { entities } = passThroughEntitiesOnReturn(inputs.facts, joint);
  return entities.flatMap(({ name, holdingKey, holding }) =>
    (holding?.otherStateTaxes ?? []).map(({ incomeTaxed, californiaIncome, ...paid }) => ({
      key: holdingKey,
      value: {
        ...paid,
        otherStateAdjustedGrossIncome: incomeTaxed,
        items: [
          {
            description: `${name} income`,
            californiaAmount: californiaIncome ?? incomeTaxed,
            otherStateAmount: incomeTaxed,
          },
        ],
        // The owner's share alone, whoever is on the owner's own return there.
        jointOtherStateReturn: false,
      },
    })),
  );
}

export const otherStateTaxesOnReturn = (inputs: ResolverInputs): OtherStateTaxFact[] => [
  ...getOtherStateTaxFacts(inputs.facts),
  ...paidByEntities(inputs),
];

export const isComplete = (input: OtherStateCreditInput) =>
  input.items !== undefined &&
  input.taxPaid !== undefined &&
  input.otherStateAdjustedGrossIncome !== undefined &&
  input.answersMissing !== true;

/* A total, or undefined while one part waits. */
const totalOf = (parts: ReadonlyArray<number | undefined>) =>
  parts.includes(undefined) ? undefined : sum(...parts);

/* Every tax paid to one state, as one copy. */
function together(paid: [OtherStateCreditInput, ...OtherStateCreditInput[]]) {
  const [first] = paid;
  const jointReturn = paid.find((each) => each.spouseCaliforniaIncome !== undefined);
  return {
    factKey: (paid.find((each) => !isComplete(each)) ?? first).factKey,
    state: first.state,
    items: paid.some(({ items }) => items === undefined)
      ? undefined
      : paid.flatMap(({ items = [] }) => items),
    taxPaid: totalOf(paid.map(({ taxPaid }) => taxPaid)),
    otherStateAdjustedGrossIncome: totalOf(
      paid.map(({ otherStateAdjustedGrossIncome }) => otherStateAdjustedGrossIncome),
    ),
    answersMissing: paid.some(({ answersMissing }) => answersMissing === true),
    spouseCaliforniaIncome: jointReturn?.spouseCaliforniaIncome,
    ownTaxPaid: totalOf(paid.filter((each) => each !== jointReturn).map(({ taxPaid }) => taxPaid)),
  };
}

/* One entry for each state, in the order of the first tax paid there. */
export function byState(paid: ReadonlyArray<OtherStateCreditInput>): OtherStateCreditInput[] {
  const states = new Map<string, [OtherStateCreditInput, ...OtherStateCreditInput[]]>();
  for (const each of paid) states.set(each.state, [...(states.get(each.state) ?? []), each]);
  return [...states.values()].map(together);
}
