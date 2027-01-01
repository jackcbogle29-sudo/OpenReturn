import { COMMUNITY_PROPERTY_KEYS, isW2FactKey, type W2FactValue } from "../../facts/index.js";
import { factsInCategory, filingStatusOf, type ResolverInputs } from "../../resolverInputs.js";
import { COMMUNITY_PROPERTY_STATES, US_STATES_AND_DC } from "./lines.js";

export const MUST_FILE_8958_KEY = "decisions.scope.must_file_8958";

/* An unrecognized state (including a spelled-out name) cannot rule out shared income. */
function couldShare(state: unknown): boolean {
  if (state === undefined || state === null) return false;
  const code = typeof state === "string" ? state.trim().toUpperCase() : "";
  return !US_STATES_AND_DC.has(code) || COMMUNITY_PROPERTY_STATES.has(code);
}

/*
 * Domicile governs (cfr-26-2025::sec::s1.66-1::a). Until stated, look at
 * home addresses, including W-2 box f, never the work state in box 15.
 * Items alone cannot tell us whether the spouse has more income to share.
 */
export function communityIncomeQuestion(inputs: ResolverInputs): Record<string, unknown> {
  if (filingStatusOf(inputs) !== "married_filing_separately") return {};
  if (typeof inputs.decisionByKey.get(MUST_FILE_8958_KEY) === "boolean") return {};
  const { splitsIncome, domicileState } = COMMUNITY_PROPERTY_KEYS;
  if (typeof inputs.factByKey.get(splitsIncome) === "boolean") return {};
  const domicile = inputs.factByKey.get(domicileState);
  const possible = domicile
    ? couldShare(domicile)
    : couldShare(inputs.factByKey.get("identity.address.state")) ||
      factsInCategory(inputs, "wages").some(
        ({ key, value }) =>
          isW2FactKey(key) && couldShare((value as W2FactValue).employee?.address?.state),
      );
  return possible ? { [splitsIncome]: undefined } : {};
}
