/* 1040Bench tb-12 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb12Decisions } from "./decisions.js";
import { tb12Key } from "./expected.js";
import { tb12Facts } from "./facts.js";
import { tb12KnownMismatches } from "./knownMismatches.js";

export const tb12Scenario: Scenario = benchScenario({
  name: "1040bench-tb-12",
  description:
    "Single CT filer: five S corporation K-1s with rental, interest, dividends, long-term gain and section 1231 gain (1040Bench).",
  facts: tb12Facts,
  decisions: tb12Decisions,
  key: tb12Key,
  knownMismatches: tb12KnownMismatches,
});
