/*
 * The lines of the key that do not match yet, by cause. The list only shrinks
 * (Scenario.knownMismatches). With decisions.scope.must_file_8995 true all six
 * match (tests/unit/federal/8995/bench1040Carryforward.test.ts).
 */

import { knownMismatches } from "../../helpers/bench1040.js";

const NO_FORM_8995 =
  "Filing choice, no dollars in 2025: a QBI loss carryforward with no other QBI item files no Form 8995 in the engine (federal/qbi/whichForm.ts).";

export const tb02KnownMismatches = knownMismatches(NO_FORM_8995, [
  "form-8995.0.line.3",
  "form-8995.0.line.11",
  "form-8995.0.line.12",
  "form-8995.0.line.13",
  "form-8995.0.line.14",
  "form-8995.0.line.16",
]);
