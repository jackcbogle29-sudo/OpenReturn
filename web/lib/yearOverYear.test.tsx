import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { YearOverYearSection } from "../app/(app)/r/[returnId]/components/YearOverYearSection";
import { comparisonSections, comparisonStatus, type YearOverYear } from "./yearOverYear";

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

const open: YearOverYear = {
  ...quiet,
  settled: false,
  checklist: [
    {
      id: "form.investment.first-prairie-bank",
      family: "investment",
      name: "First Prairie Bank",
      amount: 1840,
      status: "waiting",
    },
    { id: "form.k1.lakeview", family: "k1", name: "Lakeview LP", amount: null, status: "in" },
    { id: "line.wages", family: "wages", name: null, amount: 268410, status: "waiting" },
  ],
  questions: [{ ids: ["carry.charitable.carryover"], ask: "Which is right?" }],
  answered: [{ id: "form.k1.old", outcome: "expected", note: "Did it end? Yes." }],
  notes: [
    { id: "note.result", text: "Federal result: ..." },
    { id: "note.not_asked.line.student_loan", text: "Did you pay any?" },
  ],
};

describe("the comparison with last year", () => {
  it("lists the forms that are missing, the questions, the answers and the notes", () => {
    expect(comparisonStatus(open)).toBe("2 not in yet · 1 question");
    expect(comparisonSections(open)).toEqual([
      [
        "Not in yet",
        [
          "First Prairie Bank · $1,840 · interest or dividends",
          "Payer not named on last year's return · $268,410 · wages",
        ],
      ],
      ["To answer", ["Which is right?"]],
      ["Answered", ["Did it end? Yes."]],
      ["Explained", ["Federal result: ..."]],
      ["Not asked, for the CPA", ["Did you pay any?"]],
    ]);
  });

  it("says when nothing is open, and why two years are not compared", () => {
    expect(comparisonStatus(quiet)).toBe("Nothing to ask");
    expect(comparisonStatus({ ...quiet, settled: false })).toBe("Nothing to ask yet");
    expect(comparisonSections(quiet)).toEqual([]);
    const whyNot = "The return on file is for 2023, not for 2024.";
    expect(comparisonSections({ ...quiet, compared: "nothing", whyNot })).toEqual([
      ["Not compared", [whyNot]],
    ]);
  });
});

describe("the section of the card", () => {
  const render = (comparison: YearOverYear) =>
    renderToStaticMarkup(
      <YearOverYearSection comparison={comparison} cadeBusy={false} onAnswer={() => {}} />,
    );

  it("offers to answer with Cade while a question is open", () => {
    const html = render(open);
    expect(html).toContain("First Prairie Bank · $1,840 · interest or dividends");
    expect(html).toContain("Answer with Cade");
    expect(render(quiet)).not.toContain("Answer with Cade");
  });

  it("shows both years line by line, a blank as a dash", () => {
    const lines = [{ title: "Wages", prior: 268410, current: null }];
    expect(render({ ...open, lines })).toMatch(
      /2025 so far.*Wages<\/td><td[^>]*>\$268,410<\/td><td[^>]*>—/,
    );
    expect(render(open)).not.toContain("line by line");
  });
});
