/* 1040Bench tb-01 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb01Decisions } from "./decisions.js";
import { tb01Key } from "./expected.js";
import { tb01Facts } from "./facts.js";
import { tb01KnownMismatches } from "./knownMismatches.js";

export const tb01Scenario: Scenario = benchScenario({
  name: "1040bench-tb-01",
  description:
    "Single MN filer: five-lot 1099-B with wash sales and a noncovered lot, a 1099-DA sale, loss carryovers, two HSAs, an ISO exercise with AMT (Form 6251 Part III), Form 8995 (1040Bench).",
  facts: tb01Facts,
  decisions: tb01Decisions,
  key: tb01Key,
  knownMismatches: tb01KnownMismatches,
});
