/* 1040Bench tb-13 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb13Decisions } from "./decisions.js";
import { tb13Key } from "./expected.js";
import { tb13Facts } from "./facts.js";

export const tb13Scenario: Scenario = benchScenario({
  name: "1040bench-tb-13",
  description:
    "Single CA filer, federal only: an ISO exercise with AMT (Form 6251 Part I), an ESPP purchase with no sale (1040Bench).",
  facts: tb13Facts,
  decisions: tb13Decisions,
  key: tb13Key,
});
