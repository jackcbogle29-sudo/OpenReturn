/*
 * The small forms and the Schedules K-1 (tests/scenarios/documents): what a
 * layout prints is what its value object and its parties hold, no more and no
 * less, and every value is where the recorder says.
 */

import { describe, expect, it } from "vitest";
import { drawnProblems, notRecorded } from "../../helpers/drawnValues.js";
import { CASES, FULL_K1, PARTIES } from "./smallFormCases.js";

describe.each(CASES)("$name", ({ draw, value, notOnForm }) => {
  it("prints every value of the object and no other, each in its place", async () => {
    const { drawn } = await draw();
    expect(drawnProblems(drawn, value, PARTIES, notOnForm)).toEqual([]);
    expect(await notRecorded(draw, PARTIES)).toEqual([]);
  });

  it("gives the same bytes twice", async () => {
    const [first, second] = [await draw(), await draw()];
    expect(Buffer.from(first.pdf).equals(Buffer.from(second.pdf))).toBe(true);
  });
});

describe("a value the form has no box for", () => {
  it("throws, so that it is not lost", async () => {
    const misc = CASES.find((entry) => entry.name === "1099-MISC");
    await expect(misc?.draw({ box14: 5000 })).rejects.toThrow("no place for box14");
  });
});

describe("the software Schedule K-1", () => {
  it("prints an amount on the statement when the face says STMT", async () => {
    const full = CASES.find((entry) => entry.value === FULL_K1);
    const drawn = (await full?.draw())?.drawn ?? [];
    const pagesOf = (code: string) => {
      const at = FULL_K1.boxes.findIndex((entry) => entry.box === "13" && entry.code === code);
      return drawn
        .filter((entry) => entry.field === `boxes.${at}.amount`)
        .map((entry) => entry.page);
    };
    expect(pagesOf("A")).toEqual([1, 2, 2]);
    expect(pagesOf("ZZ")).toEqual([2]);
  });
});
