/* 1040Bench tb-11 (README.md). Federal only. */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  benchScenario,
  knownMismatches,
} from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb11Decisions } from "./decisions.js";
import { tb11Key } from "./expected.js";
import { tb11Facts } from "./facts.js";

export const tb11Scenario: Scenario = benchScenario({
  name: "1040bench-tb-11",
  description:
    "Single MO filer: S corporation K-1 with a passive rental (box 2), partnership K-1s with section 751(b) gain (11L), tax-exempt income (18) and dividends, 1099-B (1040Bench).",
  facts: tb11Facts,
  decisions: tb11Decisions,
  key: tb11Key,
  knownMismatches: knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
});
