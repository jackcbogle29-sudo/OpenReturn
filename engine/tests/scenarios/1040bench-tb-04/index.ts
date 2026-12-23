/* 1040Bench tb-04 (README.md). Federal only. */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  benchScenario,
  knownMismatches,
} from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb04Decisions } from "./decisions.js";
import { tb04Key } from "./expected.js";
import { tb04Facts } from "./facts.js";

export const tb04Scenario: Scenario = benchScenario({
  name: "1040bench-tb-04",
  description:
    "Single NC filer: ISO exercise with no AMT owed, 1099-B, capital gain distributions, section 199A dividends, two HSAs (1040Bench).",
  facts: tb04Facts,
  decisions: tb04Decisions,
  key: tb04Key,
  knownMismatches: knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
});
