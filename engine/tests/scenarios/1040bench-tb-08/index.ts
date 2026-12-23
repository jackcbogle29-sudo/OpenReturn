/* 1040Bench tb-08 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb08Decisions } from "./decisions.js";
import { tb08Key } from "./expected.js";
import { tb08Facts } from "./facts.js";

export const tb08Scenario: Scenario = benchScenario({
  name: "1040bench-tb-08",
  description:
    "MFJ RI couple with a child: rental, educator expenses, estimated payments, a state refund that is not taxable (1040Bench).",
  facts: tb08Facts,
  decisions: tb08Decisions,
  key: tb08Key,
});
