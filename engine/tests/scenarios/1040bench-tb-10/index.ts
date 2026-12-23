/* 1040Bench tb-10 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb10Decisions } from "./decisions.js";
import { tb10Key } from "./expected.js";
import { tb10Facts } from "./facts.js";

export const tb10Scenario: Scenario = benchScenario({
  name: "1040bench-tb-10",
  description:
    "Single CO filer: partnership guaranteed payments with self-employment tax (1040Bench).",
  facts: tb10Facts,
  decisions: tb10Decisions,
  key: tb10Key,
});
