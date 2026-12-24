/* 1040Bench tb-02 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb02Decisions } from "./decisions.js";
import { tb02Key } from "./expected.js";
import { tb02Facts } from "./facts.js";
import { tb02KnownMismatches } from "./knownMismatches.js";

export const tb02Scenario: Scenario = benchScenario({
  name: "1040bench-tb-02",
  description:
    "Single MI filer, 65+ and blind: oil and gas royalties with depletion, S corporation K-1 box 10 codes B and C (Forms 4684, 4797, 6781), senior deduction, QBI loss carryforward (1040Bench).",
  facts: tb02Facts,
  decisions: tb02Decisions,
  key: tb02Key,
  knownMismatches: tb02KnownMismatches,
});
