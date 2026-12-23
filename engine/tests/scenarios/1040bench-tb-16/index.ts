/* 1040Bench tb-16 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb16Decisions } from "./decisions.js";
import { tb16Key } from "./expected.js";
import { tb16Facts } from "./facts.js";

export const tb16Scenario: Scenario = benchScenario({
  name: "1040bench-tb-16",
  description:
    "Single VA filer: two employers with excess Social Security tax, one W-2 corrected by Form W-2c (1040Bench).",
  facts: tb16Facts,
  decisions: tb16Decisions,
  key: tb16Key,
});
