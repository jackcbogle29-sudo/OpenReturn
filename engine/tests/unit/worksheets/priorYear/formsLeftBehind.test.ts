import { describe, expect, it } from "vitest";
import { PRIOR_YEAR_RETURN_KEYS } from "../../../../src/facts/index.js";
import { formsLeftBehind } from "../../../../src/worksheets/priorYear/index.js";

const dorian = { firstName: "Dorian", lastName: "Chen", ssn: "400-00-0902" };
const marcus = { firstName: "Marcus", lastName: "Chen", ssn: "400-00-0901" };

const returnOf = (taxpayer?: object, returnYear = 2024) => ({
  key: PRIOR_YEAR_RETURN_KEYS.form1040,
  value: { returnYear, taxpayer, lines: { line15: 60_000 } },
});
const lossesOf = (returnYear: number) => ({
  key: PRIOR_YEAR_RETURN_KEYS.scheduleD,
  value: { returnYear, line15: -30_000, line16: -30_000 },
});

describe("the forms that a new reading of last year's return leaves behind", () => {
  const gone = [PRIOR_YEAR_RETURN_KEYS.scheduleD];

  it("are those of another person's or another year's return that the right one lacks", () => {
    const right = [returnOf(marcus)];
    expect(formsLeftBehind([returnOf(dorian), lossesOf(2024)], right)).toEqual(gone);
    /* His father, of the same name. */
    const senior = { ...marcus, ssn: "300-12-4567" };
    expect(formsLeftBehind([returnOf(senior), lossesOf(2024)], right)).toEqual(gone);
    expect(formsLeftBehind([returnOf(marcus, 2023), lossesOf(2023)], right)).toEqual(gone);
    const withLosses = [returnOf(marcus), lossesOf(2024)];
    expect(formsLeftBehind([returnOf(dorian), lossesOf(2024)], withLosses)).toEqual([]);
  });

  it("are none when another file of the same return comes in", () => {
    const onFile = [returnOf(marcus), lossesOf(2024)];
    expect(formsLeftBehind(onFile, [returnOf(marcus)])).toEqual([]);
    const california = { key: PRIOR_YEAR_RETURN_KEYS.form540, value: { returnYear: 2024 } };
    expect(formsLeftBehind(onFile, [california])).toEqual([]);
    expect(formsLeftBehind([], [returnOf(marcus)])).toEqual([]);
    /* A name that was not read does not say whose it is. */
    expect(formsLeftBehind(onFile, [returnOf()])).toEqual([]);
  });

  it("are not emptied twice: the newest row of a form counts", () => {
    const emptied = { key: PRIOR_YEAR_RETURN_KEYS.scheduleD, value: null };
    const onFile = [emptied, returnOf(dorian), lossesOf(2024)];
    expect(formsLeftBehind(onFile, [returnOf(marcus)])).toEqual([]);
  });
});
