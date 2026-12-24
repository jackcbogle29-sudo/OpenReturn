import type { YearOverYear } from "@openreturn/engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { comparisonParts, YearOverYearSection } from "../src/ui/YearOverYearSection";

const quiet: YearOverYear = {
  compared: "all",
  whyNot: null,
  settled: true,
  checklist: [],
  questions: [],
  answered: [],
  notes: [],
  lines: [],
};

const source = { status: "waiting", matchedTo: null, why: null } as const;

const open: YearOverYear = {
  ...quiet,
  settled: false,
  checklist: [
    {
      ...source,
      id: "form.investment.first-prairie-bank",
      family: "investment",
      name: "First Prairie Bank",
      amount: 1840,
    },
    {
      ...source,
      id: "form.k1.lakeview",
      family: "k1",
      name: "Lakeview LP",
      amount: null,
      status: "in",
    },
    { ...source, id: "line.wages", family: "wages", name: null, amount: 268410 },
  ],
  questions: [{ ids: ["carry.charitable.carryover"], ask: "Which is right?" }],
  answered: [{ id: "form.k1.old", outcome: "expected", note: "Did it end? Yes." }],
  notes: [
    { id: "note.result", text: "Federal result: ..." },
    { id: "note.not_asked.line.student_loan", text: "Did you pay any?" },
  ],
  lines: [{ title: "Wages", prior: 268410, current: null }],
};

describe("this year's return beside last year's", () => {
  it("lists the forms that are missing, the questions, the answers and the notes", () => {
    expect(comparisonParts(open)).toEqual([
      [
        "Not in yet",
        [
          "First Prairie Bank · $1,840 · interest or dividends",
          "Payer not named on last year's return · $268,410 · wages",
        ],
      ],
      ["Cade will ask", ["Which is right?"]],
      ["Answered", ["Did it end? Yes."]],
      ["Explained", ["Federal result: ..."]],
      ["For the CPA", ["Did you pay any?"]],
    ]);
  });

  it("shows both years line by line, and says when there is nothing to ask", () => {
    const render = (comparison: YearOverYear) =>
      renderToStaticMarkup(createElement(YearOverYearSection, { comparison, taxYear: 2025 }));
    expect(render(open)).toMatch(/2025 so far.*Wages<\/td><td[^>]*>\$268,410<\/td><td[^>]*>—/);
    expect(render(open)).not.toContain("Nothing to ask");
    expect(render(quiet)).toContain("Nothing to ask.");
    expect(render({ ...quiet, settled: false })).toContain("Nothing to ask yet.");
  });
});
