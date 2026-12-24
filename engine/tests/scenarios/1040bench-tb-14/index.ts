/* 1040Bench tb-14 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb14Decisions } from "./decisions.js";
import { tb14Key } from "./expected.js";
import { tb14Facts } from "./facts.js";

export const tb14Scenario: Scenario = benchScenario({
  name: "1040bench-tb-14",
  description: "Single NY filer: one W-2 with tips, box 11 and five box 12 codes (1040Bench).",
  facts: tb14Facts,
  decisions: tb14Decisions,
  key: tb14Key,
});
