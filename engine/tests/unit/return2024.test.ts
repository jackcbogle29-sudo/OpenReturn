import { describe, expect, it } from "vitest";
import type {
  PriorYearForm1040Lines,
  PriorYearSchedule1FactValue,
  PriorYearSchedule2FactValue,
  PriorYearSchedule3FactValue,
  PriorYearScheduleAFactValue,
  PriorYearScheduleDFactValue,
} from "../../src/facts/index.js";
import type { DrawnValue } from "../scenarios/documents/draw.js";
import MAP from "../scenarios/families/map2024.json" with { type: "json" };
import {
  return2024Pdf,
  type LastYear2024,
  type Return2024,
} from "../scenarios/families/return2024.js";
import { payers2024, readDocuments } from "../scenarios/families/return2024Documents.js";
import type { Form2024 } from "../scenarios/families/return2024Lines.js";
import { addForm, openBook } from "../scenarios/families/return2024Sheet.js";

/* A line that the prior-year facts hold and no box prints fails to compile here. */
type Unprinted =
  | Exclude<keyof PriorYearForm1040Lines, keyof LastYear2024["form1040"]>
  | Exclude<keyof PriorYearSchedule1FactValue, keyof NonNullable<LastYear2024["schedule1"]>>
  | Exclude<keyof PriorYearSchedule2FactValue, keyof NonNullable<LastYear2024["schedule2"]>>
  | Exclude<keyof PriorYearSchedule3FactValue, keyof NonNullable<LastYear2024["schedule3"]>>
  | Exclude<keyof PriorYearScheduleAFactValue, keyof NonNullable<LastYear2024["scheduleA"]>>
  | Exclude<keyof PriorYearScheduleDFactValue, keyof NonNullable<LastYear2024["scheduleD"]>>;
const unprinted: [Unprinted] extends ["returnYear"] ? true : Unprinted = true;

const interest = (id: string, payerName: string, box1: number) =>
  ["investment_income", `account.${id}.interest`, { payerName, box1 }] as const;

/* A retired couple with a job, a pension, one bank and one sale at a loss. */
function couple(): Return2024 {
  return {
    filingStatus: "married_filing_jointly",
    taxpayer: { first: "Ida M", last: "Quennel", ssn: "400-00-9501", dob: "1949-05-06" },
    spouse: { first: "Otto", last: "Quennel", ssn: "400-00-9502", dob: "1961-02-03" },
    dependents: [
      {
        ...{ first: "Wren", last: "Quennel", ssn: "400-00-9503", dob: "2008-01-01" },
        relationship: "Grandchild",
      },
    ],
    address: { street: "5 Tarn Lane", city: "Alder Prairie", state: "TX", zip: "76999" },
    lastYear: {
      form1040: {
        ...{ line1z: 41200, line2b: 2300, line5b: 30000, line7: -3000, line9: 70500 },
        ...{ line11: 70500, line12: 30750, line15: 39750, line16: 4308, line19: 2000 },
        ...{ line22: 2308, line24: 2308, line25d: 6100, line34: 3792, line36: 1000 },
      },
      scheduleD: { line14: -900, line15: -4100, line16: -4100, line21: -3000 },
    },
    documents: [
      [
        "wages",
        "employer.mill",
        { employerName: "Tarn Mill Co.", employerEin: "00-0091901", box1: 41200.4, box2: 3100 },
      ],
      [
        "retirement",
        "payer.guild.distributions.1",
        {
          ...{ payerName: "Millers Guild Pension", payerTin: "00-0091902", box1: 32000 },
          ...{ box2a: 30000, box4: 3000, box7: "7", box7IraSepSimple: false },
        },
      ],
      interest("prairie", "First Prairie Bank, N.A.", 2300),
      [
        "investment_income",
        "account.ridge.trades.r-1",
        {
          ...{ tradeId: "r-1", description: "QUARRY PEAK", quantity: 40, dateAcquired: "04/02/19" },
          ...{ dateSold: "06/03/24", proceeds: 5000, costBasis: 8200 },
        },
      ],
    ],
    print: {
      saleBoxes: { "r-1": "D" },
      lines: {
        ...{ schedule8812: { line4: 1, line5: 2000, line9: 400000, line13: 4308, line14: 2000 } },
      },
    },
  };
}

const textsOf = (drawn: DrawnValue[], field: string) =>
  drawn.filter((value) => value.field === field).map((value) => value.text);

describe("the map of the 2024 blanks", () => {
  it("prints every line of the prior-year facts", () => {
    expect(unprinted).toBe(true);
    // What the year-over-year check reads beside them.
    expect(MAP.form1040.lines).toHaveProperty("line6a");
    expect(MAP.schedule1.lines).toHaveProperty("line19a");
    expect(MAP.schedule3.lines).toMatchObject({ line2: "f1_04", line3: "f1_05" });
  });

  it.each(Object.keys(MAP) as Form2024[])("names each box of %s once", async (form) => {
    const { lines, boxes, rows } = MAP[form];
    const widgets = [Object.values(lines), Object.values(boxes), Object.values(rows)].flat(3);
    expect(new Set(widgets).size).toBe(widgets.length);
    const book = await openBook(false);
    const sheet = await addForm(book, form);
    sheet.row(
      widgets,
      widgets.map((widget) => ["1", widget]),
    );
    // Two boxes in one place would be a wrong name in the map.
    const places = book.drawn.map(({ page, box }) => [page, ...box.slice(0, 2)].join());
    expect(new Set(places).size).toBe(widgets.length);
  });
});

describe("return2024Pdf", () => {
  it("prints the typed lines, and the sums and copies that follow from them", async () => {
    const { drawn } = await return2024Pdf(couple());
    const line = (name: string) => textsOf(drawn, name);
    expect(line("form_1040.lines.line1a")).toEqual(["41,200"]);
    expect(line("form_1040.lines.line5a")).toEqual(["32,000"]);
    expect(line("form_1040.lines.line7")).toEqual(["(3,000)"]);
    expect(line("form_1040.lines.line14")).toEqual(["30,750"]);
    expect(line("form_1040.lines.line25b")).toEqual(["3,000"]);
    expect(line("form_1040.lines.line33")).toEqual(["6,100"]);
    expect(line("form_1040.lines.line35a")).toEqual(["2,792"]);
    expect(line("schedule_d.line8b.h")).toEqual(["(3,200)"]);
    // Schedule D prints the parentheses of these two.
    expect(line("schedule_d.line14")).toEqual(["900"]);
    expect(line("schedule_d.line21")).toEqual(["3,000"]);
    expect(line("form_8949.r-1.gain")).toEqual(["(3,200)"]);
    expect(line("recurring_sources.interestPayers.0.amount")).toEqual(["2,300"]);
    expect(line("form_1040.dependents.0.childTaxCredit")).toEqual(["X"]);
    expect(line("form_1040.taxpayer.bornBeforeThreshold")).toEqual(["X"]);
    expect(line("form_1040.spouse.bornBeforeThreshold")).toEqual([]);
  });

  it("puts each value in its box", async () => {
    const { drawn } = await return2024Pdf(couple());
    const at = (field: string) => {
      const value = drawn.find((entry) => entry.field === field);
      if (value === undefined) throw new Error(`${field} is not drawn`);
      const [left, top, width, height] = value.box;
      return [value.page, Math.round(left + width), Math.round(top + height / 2)];
    };
    // Page, right edge, middle: read off the blanks.
    expect(at("form_1040.lines.line1z")).toEqual([1, 574, 540]);
    expect(at("form_1040.lines.line5a")).toEqual([1, 321, 588]);
    expect(at("form_1040.lines.line16")).toEqual([2, 574, 42]);
    expect(at("form_1040.lines.line36")).toEqual([2, 479, 354]);
    expect(at("form_1040.spouse.ssn")).toEqual([1, 573, 119]);
    expect(at("recurring_sources.interestPayers.0.amount")).toEqual([3, 574, 150]);
    expect(at("schedule_d.line14")).toEqual([4, 571, 702]);
    expect(at("schedule_d.line21")).toEqual([5, 571, 426]);
  });

  it("gives the same bytes each time", async () => {
    const [first, second] = [await return2024Pdf(couple()), await return2024Pdf(couple())];
    expect(Buffer.from(first.pdf).equals(Buffer.from(second.pdf))).toBe(true);
  });

  it("masks numbers and continues a long list in a preparer's packet", async () => {
    const input = couple();
    const banks = Array.from({ length: 15 }, (_, i) => interest(`b-${i}`, `Bank ${i}`, 100 + i));
    const { drawn } = await return2024Pdf({
      ...input,
      documents: [...input.documents, ...banks],
      lastYear: {
        form1040: {
          ...{ line1z: 41200, line2b: 3905, line5b: 30000, line7: -3000, line9: 72105 },
          ...{ line11: 72105, line12: 30750, line15: 41355, line16: 4499, line19: 2000 },
          ...{ line24: 2499, line25d: 6100 },
        },
        scheduleD: input.lastYear.scheduleD,
      },
      print: {
        ...input.print,
        preparer: {
          ...{ name: "Isolde Marrowby", firm: "Marrowby & Thackett", street: "310 Lantern Street" },
          ...{ cityStateZip: "Alder Prairie, TX 76999", phone: "(512) 555-0147" },
        },
      },
    });
    expect(drawn.filter((value) => /400-?00-?9|00-0091/.test(value.text))).toEqual([]);
    expect(textsOf(drawn, "form_1040.taxpayer.ssn")).toEqual(["XXXXX9501"]);
    expect(textsOf(drawn, "recurring_sources.w2Employers.0.ein")).toEqual(["XX-XXX1901"]);
    // 13 rows, then the statement: payers 13 to 15.
    expect(textsOf(drawn, "schedule_b.interestPayers.statement")).toEqual([
      "See attached statement",
    ]);
    expect(textsOf(drawn, "schedule_b.interestPayers.statementAmount")).toEqual(["339", "339"]);
    expect(textsOf(drawn, "recurring_sources.interestPayers.15.name")).toEqual(["Bank 14"]);
  });

  it("refuses lines that do not fit the paper", async () => {
    const draw = (lastYear: Partial<LastYear2024>, more: Partial<Return2024> = {}) => {
      const input = couple();
      return return2024Pdf({ ...input, ...more, lastYear: { ...input.lastYear, ...lastYear } });
    };
    const { form1040 } = couple().lastYear;
    // @ts-expect-error Form 1040 prints no line 99.
    await expect(draw({ form1040: { ...form1040, line99: 1 } })).rejects.toThrow("no line99");
    await expect(draw({ form1040: { ...form1040, line24: 2310 } })).rejects.toThrow(
      'form1040.line24 is typed as 2310, but "22 + 23" makes 2308',
    );
    await expect(draw({ form1040: { ...form1040, line2b: 2200 } })).rejects.toThrow("line2b");
    await expect(draw({ scheduleD: undefined })).rejects.toThrow("scheduleD is missing");
    await expect(draw({ scheduleD: { line14: 900 } })).rejects.toThrow("in parentheses");
    await expect(draw({ schedule3: { line1: 50 } })).rejects.toThrow("line22");
    await expect(draw({}, { print: {} })).rejects.toThrow("r-1 has no box");
    await expect(
      draw({ other: [["prior_year_return", "prior_year_return.nol", {}]] }),
    ).rejects.toThrow("prior_year_return.nol is on no page");
  });
});

describe("payers2024", () => {
  it("names payers only where the return does", () => {
    const small = readDocuments([interest("a", "Bank A", 900), interest("b", "Bank B", 600)]);
    expect(payers2024(small).interestPayers).toEqual([]);
    const large = readDocuments([interest("a", "Bank A", 900), interest("b", "Bank B", 601)]);
    expect(payers2024(large).interestPayers).toEqual([
      { name: "Bank A", amount: 900 },
      { name: "Bank B", amount: 601 },
    ]);
    expect(
      payers2024(readDocuments(couple().documents), { copies: "masked" }).retirementPayers,
    ).toEqual([{ name: "Millers Guild Pension", ein: "XX-XXX1902", amount: 32000 }]);
  });
});
