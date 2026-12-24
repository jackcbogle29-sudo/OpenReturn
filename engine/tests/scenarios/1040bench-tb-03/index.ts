/* 1040Bench tb-03 (README.md). Federal only. */

import {
  SALES_ON_FORM_8949,
  SCHEDULE_D_LINE_1A,
  benchScenario,
  knownMismatches,
} from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb03Decisions } from "./decisions.js";
import { tb03Key } from "./expected.js";
import { tb03Facts } from "./facts.js";

export const tb03Scenario: Scenario = benchScenario({
  name: "1040bench-tb-03",
  description:
    "MFJ WI couple with a child: rental, limited partner K-1, four-lot 1099-B, dividends, estimated payments (1040Bench).",
  facts: tb03Facts,
  decisions: tb03Decisions,
  key: tb03Key,
  knownMismatches: knownMismatches(SALES_ON_FORM_8949, SCHEDULE_D_LINE_1A),
});
