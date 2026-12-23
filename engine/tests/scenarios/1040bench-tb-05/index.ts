/* 1040Bench tb-05 (README.md). Federal only. */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  benchScenario,
  knownMismatches,
} from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb05Decisions } from "./decisions.js";
import { tb05Key } from "./expected.js";
import { tb05Facts } from "./facts.js";

export const tb05Scenario: Scenario = benchScenario({
  name: "1040bench-tb-05",
  description:
    "Single OR filer who itemizes: medical, state tax, mortgage; S corporation K-1 with royalties (box 6), 1099-B, loss carryovers (1040Bench).",
  facts: tb05Facts,
  decisions: tb05Decisions,
  key: tb05Key,
  knownMismatches: knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
});
