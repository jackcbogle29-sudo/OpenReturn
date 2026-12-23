/* 1040Bench tb-15 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb15Decisions } from "./decisions.js";
import { tb15Key } from "./expected.js";
import { tb15Facts } from "./facts.js";

export const tb15Scenario: Scenario = benchScenario({
  name: "1040bench-tb-15",
  description:
    "Single PA filer: an early IRA distribution with the 10% additional tax (1040Bench).",
  facts: tb15Facts,
  decisions: tb15Decisions,
  key: tb15Key,
});
