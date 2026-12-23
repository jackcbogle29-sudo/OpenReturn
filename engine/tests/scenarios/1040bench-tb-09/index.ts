/* 1040Bench tb-09 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb09Decisions } from "./decisions.js";
import { tb09Key } from "./expected.js";
import { tb09Facts } from "./facts.js";
import { tb09KnownMismatches } from "./knownMismatches.js";

export const tb09Scenario: Scenario = benchScenario({
  name: "1040bench-tb-09",
  description:
    "MFS VA filer: four partnership K-1s with capital gains (boxes 8 and 9a), section 1256 gain (11C) and canceled debt (11E) (1040Bench).",
  facts: tb09Facts,
  decisions: tb09Decisions,
  key: tb09Key,
  knownMismatches: tb09KnownMismatches,
});
