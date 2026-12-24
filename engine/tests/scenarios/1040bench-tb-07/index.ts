/* 1040Bench tb-07 (README.md). Federal only. */

import { benchScenario } from "../../helpers/bench1040.js";
import type { Scenario } from "../../types.js";
import { tb07Decisions } from "./decisions.js";
import { tb07Key } from "./expected.js";
import { tb07Facts } from "./facts.js";

export const tb07Scenario: Scenario = benchScenario({
  name: "1040bench-tb-07",
  description:
    "HOH GA filer: child tax credit, dependent care credit (Form 2441), student loan interest, taxable, Treasury and tax-exempt interest (1040Bench).",
  facts: tb07Facts,
  decisions: tb07Decisions,
  key: tb07Key,
});
