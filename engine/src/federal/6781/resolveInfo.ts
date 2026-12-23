import {
  SECTION_1256_CARRYBACK_KEY,
  STRADDLE_ELECTIONS_KEY,
  form6781AmountFactKeys,
  form6781FactKeys,
  getForm6781AdjustmentFacts,
  getSection1256Facts,
  getStraddlePositionFacts,
  getYearEndPositionFacts,
  type Section1256CarrybackFactValue,
  type StraddleElectionsFactValue,
} from "../../facts/index.js";
import { sum } from "../../money.js";
import { filingStatusOf, resolveMustFile, type ResolverInputs } from "../../resolverInputs.js";
import { unsupported } from "../../types.js";
import { k1EntitiesWithRoute, receivedOnReturn } from "../passThrough/receipts.js";
import type { Form6781FilingInfo } from "./filingInfo.js";
import { line1Row, type Line1Row } from "./lines.js";
import { form6781Plan, type Form6781Inputs } from "./plan.js";

const FORM_ID = "form-6781";

/* The K-1s with a net gain or loss from section 1256 contracts, one printed "STMT" too. */
const k1Keys = (inputs: ResolverInputs): string[] => [
  ...new Set(k1EntitiesWithRoute(inputs, "form_6781_line_1").map(({ entity }) => entity.key)),
];

/* The facts and K-1s whose Form 6781 amount goes on Schedule D: a must-file answer there. */
export const form6781AmountKeys = (inputs: ResolverInputs): string[] => [
  ...form6781AmountFactKeys(inputs.facts),
  ...k1Keys(inputs),
];

/*
 * One line 1 row for each K-1: "Net short-term and long-term gain (loss) from
 * section 1256 contracts. Report this amount on Form 6781"
 * (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02, code C;
 * irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b02), the partnership's
 * or S corporation's name in column (a).
 */
function k1Rows(inputs: ResolverInputs): Pick<Form6781Inputs, "rows" | "openRow"> & {
  missing: string[];
} {
  const receipt = receivedOnReturn(inputs, "form_6781_line_1");
  if (receipt.kind === "waiting") {
    return { rows: [], openRow: "waits", missing: receipt.factKeys };
  }
  if (receipt.kind === "unsupported") {
    return { rows: [], openRow: unsupported(receipt.reason), missing: [] };
  }
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const rows = entities.map((entity): Line1Row => {
    const own = receipt.items.filter((each) => each.entity === entity);
    return { account: entity.name, amount: sum(...own.map(({ item }) => item.amount)) };
  });
  return { rows, missing: [] };
}

/*
 * Who files: "Use Form 6781 to report: Any capital gain or loss on section 1256
 * contracts under the mark-to-market rules, and Gains and losses under section
 * 1092 from straddle positions" (irs-6781-form-2025::sec::general-instructions::b01).
 * A 1099-B with boxes 8–11, a contract with no 1099-B, a straddle position, a
 * line 4 item or a box C election (form6781FactKeys) files the form, and so does
 * a K-1's section 1256 amount; the explicit decision still wins.
 */
export function resolve6781Info(inputs: ResolverInputs): Form6781FilingInfo {
  const triggers = [...form6781FactKeys(inputs.facts), ...k1Keys(inputs)];
  const mustFile = resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_6781",
    fallbacks: [
      {
        rule: `fallback: ${triggers.length} section 1256, straddle or Form 6781 fact(s) present`,
        value: triggers.length > 0,
        triggeredByFactKeys: triggers,
      },
    ],
  });
  const filed = { mustFile: { [FORM_ID]: mustFile } };
  if (mustFile.value !== true) return filed;
  const { rows, openRow, missing } = k1Rows(inputs);
  const plan = form6781Plan({
    rows: [...getSection1256Facts(inputs.facts).map(line1Row), ...rows],
    openRow,
    adjustments: getForm6781AdjustmentFacts(inputs.facts),
    positions: getStraddlePositionFacts(inputs.facts),
    yearEnd: getYearEndPositionFacts(inputs.facts),
    elections: inputs.factByKey.get(STRADDLE_ELECTIONS_KEY) as
      StraddleElectionsFactValue | undefined,
    carryback: inputs.factByKey.get(SECTION_1256_CARRYBACK_KEY) as
      Section1256CarrybackFactValue | undefined,
    filingStatus: filingStatusOf(inputs),
  });
  return { ...filed, form6781: plan, missingInputs: { [FORM_ID]: [...plan.missing, ...missing] } };
}
