/*
 * A trust K-1's estate tax and capital loss carryover on a California return
 * (schedule-ca/partIIStated.ts, k1LossCarryover.ts). California allows no
 * deduction for the estate tax
 * (ca-540-sched-ca-inst-2025::sec::line-16-other-itemized-deductions::b02), and
 * its carryover goes on Schedule D (540) line 6 (DECISION schedule-d-ca-2).
 */

import { describe, expect, it } from "vitest";
import {
  caScheduleCaSubtractionKey,
  K1_CATEGORY,
  type K1Box,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";
import { californiaCapitalDifference } from "../../../../src/state/ca/3526/dispositions.js";
import {
  ITEMIZED,
  itemizedFacts,
  TRUST_HOLDING_KEY,
  TRUST_K1_KEY,
  trustFact,
  trustReturn,
} from "../../federal/passThrough/trustReturn.js";

const RESIDENT = {
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
};
const NONRESIDENT = {
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.must_file_540nr": true,
  "decisions.scope.ca_residency": "non_resident",
};

const COLUMN_A = "schedule-ca.5.page2.other_deductions_16_federal";
const COLUMN_B = "schedule-ca.5.page2.other_deductions_16_subtractions";

describe("Schedule CA Part II line 16 takes off a trust's estate tax", () => {
  const itemizing = (boxes: K1Box[], stated?: number) =>
    trustReturn({
      boxes,
      facts: [
        ...itemizedFacts(5000),
        ...(stated === undefined
          ? []
          : [trustFact("state_local_tax", caScheduleCaSubtractionKey("p2_16"), stated)]),
      ],
      decisions: { ...ITEMIZED, ...RESIDENT },
    });

  it("in column B, the whole amount of box 10", () => {
    const { value } = itemizing([{ box: "10", amount: 1200.6 }]);
    expect(value(COLUMN_A)).toBe(1201);
    expect(value(COLUMN_B)).toBe(1201);
  });

  it("on top of what the couple states, never more than column A", () => {
    const { value } = itemizing([{ box: "10", amount: 1200 }], 300);
    expect(value(COLUMN_B)).toBe(1200);
  });

  it("takes the trust's state income tax off on line 5a, and leaves its property taxes", () => {
    const { value } = itemizing([
      { box: "11", code: "B", kind: "state_income_tax", amount: 2500 },
      { box: "11", code: "B", kind: "real_estate_tax", amount: 1000 },
    ]);
    expect(value("schedule-ca.4.page2.taxes_5a_subtractions")).toBe(2500);
    expect(value("schedule-ca.4.page2.taxes_5b_federal")).toBe(6000);
    expect(value(COLUMN_B)).toBeUndefined();
  });
});

/* The trust's last year: net short-term 0 - 2,000, net long-term 7,000 - 9,000. */
const LOSSES: K1Box[] = [
  { box: "4a", amount: 7000 },
  { box: "11", code: "C", amount: 2000 },
  { box: "11", code: "D", amount: 9000 },
];

describe("Schedule D (540) line 6 with a trust's carryover", () => {
  const resident = (holding: Partial<K1HoldingFactValue>, boxes = LOSSES) =>
    trustReturn({ boxes, holding, decisions: RESIDENT });

  it("does not file when California's amounts are the federal ones: 11,000 and 7,000", () => {
    const { value, files, missing } = resident({
      californiaCapitalGain: 7000,
      californiaCapitalLossCarryover: 11000,
    });
    expect(files("schedule-d-ca")).toBe(false);
    expect(missing("schedule-d-ca")).toEqual([]);
    // 450,000 less the $3,000 limit on both returns.
    expect(value("form-540.line.13_federal_agi")).toBe(447000);
    expect(value("form-540.line.17_ca_agi")).toBe(447000);
  });

  it("adds back 2,000 when California's carryover is 8,000: a loss of 1,000, not 3,000", () => {
    const { value, files } = resident({
      californiaCapitalGain: 7000,
      californiaCapitalLossCarryover: 8000,
    });
    expect(files("schedule-d-ca")).toBe(true);
    expect(value("schedule-d-ca.3.line.6")).toBe(8000);
    // Line 8: 7,000 - 8,000. Line 10 is the federal -3,000, line 11 is -1,000.
    expect(value("schedule-d-ca.3.line.10")).toBe(-3000);
    expect(value("schedule-d-ca.3.line.11")).toBe(-1000);
    expect(value("schedule-d-ca.3.line.12b")).toBe(2000);
    expect(value("schedule-ca.0.line.7a_additions")).toBe(2000);
    expect(value("form-540.line.17_ca_agi")).toBe(449000);
  });

  it("waits for California's amount: Schedule D (540) files and asks the holding", () => {
    const { value, files, missing } = resident({ californiaCapitalGain: 7000 });
    expect(files("schedule-d-ca")).toBe(true);
    expect(missing("schedule-d-ca")).toEqual([TRUST_HOLDING_KEY]);
    expect(value("schedule-d-ca.3.line.11")).toBeUndefined();
    expect(value("form-540.line.17_ca_agi")).toBeUndefined();
    // The federal return does not wait.
    expect(value("form-1040.line.11a")).toBe(447000);
  });

  it("asks nothing on a return with no California form", () => {
    const { pending } = trustReturn({ boxes: LOSSES });
    expect(pending).toEqual([]);
  });

  it("goes on Schedule D (540NR) line 6 too", () => {
    const { value, missing } = trustReturn({
      boxes: LOSSES,
      holding: { californiaCapitalGain: 7000, californiaCapitalLossCarryover: 8000 },
      decisions: NONRESIDENT,
    });
    expect(missing("schedule-d-540nr")).toEqual([]);
    expect(value("schedule-d-540nr.0.line.6")).toBe(8000);
    const waiting = trustReturn({ boxes: LOSSES, decisions: NONRESIDENT });
    expect(waiting.missing("schedule-d-540nr")).toEqual([TRUST_HOLDING_KEY]);
  });
});

describe("FTB 3526 line 4 with a trust's carryover", () => {
  const difference = (boxes: K1Box[], californiaCapitalLossCarryover?: number) =>
    californiaCapitalDifference(
      makeResolverInputs({
        facts: [
          trustFact(K1_CATEGORY, TRUST_K1_KEY, {
            form: "1041",
            entityName: "Ash Family Trust",
            entityEin: "00-0004242",
            boxes,
          }),
          trustFact(K1_CATEGORY, TRUST_HOLDING_KEY, {
            owner: "taxpayer",
            californiaCapitalLossCarryover,
          }),
        ],
        decisions: [],
      }),
    );
  const LONG_TERM: K1Box[] = [{ box: "11", code: "D", amount: 9000 }];

  it("is 1,000 more long-term gain when California carries 8,000 of 9,000", () => {
    expect(difference(LONG_TERM, 8000)).toMatchObject({ shortTerm: 0, longTerm: 1000 });
    expect(difference(LONG_TERM, 9000)).toMatchObject({ shortTerm: 0, longTerm: 0 });
  });

  it("waits while it is not stated", () => {
    expect(difference(LONG_TERM).waitsOn).toEqual([TRUST_HOLDING_KEY]);
  });

  it("is a gap when the federal K-1 has both terms: the owner states one amount", () => {
    expect(difference(LOSSES, 8000).gap).toContain("line 4c needs its long-term part");
    expect(difference(LOSSES, 11000).gap).toBeUndefined();
  });
});
