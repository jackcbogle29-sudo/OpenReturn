/* 1040Bench tb-06 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb06Decisions } from "./decisions.js";
import { tb06Key } from "./expected.js";
import { tb06Facts } from "./facts.js";

export const tb06Scenario: Scenario = benchScenario({
  name: "1040bench-tb-06",
  description:
    "MFJ KY couple: one partnership K-1 and one S corporation K-1, rental, a parent as other dependent (1040Bench).",
  facts: tb06Facts,
  decisions: tb06Decisions,
  key: tb06Key,
});
