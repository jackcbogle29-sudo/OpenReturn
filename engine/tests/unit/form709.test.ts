import {
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFRawStream,
  PDFTextField,
  decodePDFRawStream,
} from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { giftTax } from "../../src/federal/709/tax.js";
import { FORMS, prepareGiftReturns, type DonorDetails, type GiftInput } from "../../src/index.js";

const person = { status: "US", history: [], prior529: [] } satisfies GiftInput["giver"];
const base: GiftInput = { year: 2026, household: "single", giver: person, gifts: [] };
type Gift = GiftInput["gifts"][number];
const gift = (amount: number, to = "Ben", kind: Gift["kind"] = "cash"): Gift => ({
  owner: "giver",
  amount,
  to: [to],
  kind,
  date: "2026-09-10",
});
const account = (name: string): Gift => ({
  ...gift(5000, name, "Trump account"),
  birthYear: 2016,
  cashContribution: true,
  skip: false,
});
const prior = (year: number, taxable: number) => ({ year, taxable, office: "Kansas City" });
const history = [prior(2023, 400000), prior(2024, 250000)];
const ben = {
  label: "Ben",
  name: "Ben Example",
  address: "1 Test Way, Test, CA 00000",
  relationship: "Son",
  skip: false,
};
const donee = (label: string) => ({
  ...ben,
  label,
  name: label + " Example",
  relationship: ["Church", "University"].includes(label) ? "None" : "Child",
});
const donor = {
  first: "Nora",
  last: "Example",
  ssn: "666-01-0001",
  street: "1 Test Way",
  city: "Test",
  state: "CA",
  zip: "00000",
  domicile: "CA",
  citizenship: "United States",
  extended: false,
  prepaid: 0,
  foreignTax: false,
  restoredExclusion: false,
  previous: [] as typeof history,
  donees: [ben, donee("Cleo"), donee("Alex"), donee("Church"), donee("University")],
};
const spouse = { ...donor, first: "Runa", ssn: "666-01-0002" };
const couple = { ...base, household: "married", partner: person } satisfies GiftInput;
const shared = { ...gift(70000), owner: "community" } satisfies Gift;
const blank = vi.fn(({ relativeDir, taxYear }: { relativeDir: string; taxYear: number }) =>
  readFile(
    resolve(__dirname, "../../../sources", String(taxYear), "forms", relativeDir, "blank.pdf"),
  ),
);
const build = (gifts: Gift[], fields: Partial<DonorDetails> = {}, input = base) =>
  prepareGiftReturns(
    { ...input, gifts },
    { giver: { ...donor, ...fields }, partner: spouse },
    blank,
    { flatten: false },
  );

async function read(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getPageCount()).toBe(10);
  const fields = pdf.getForm().getFields();
  expect(fields.filter((field) => !field.isReadOnly())).toHaveLength(1142);
  return (name: string, index = 0) => {
    const field = fields.find((widget) =>
      widget.getName().endsWith("." + name + "[" + index + "]"),
    );
    if (field instanceof PDFCheckBox) return field.isChecked();
    if (field instanceof PDFTextField) return field.getText() ?? "";
    throw new Error(name + " not on Form 709");
  };
}
const amounts = (
  box: Awaited<ReturnType<typeof read>>,
  prefix: string,
  start: number,
  count: number,
) => Array.from({ length: count }, (_, i) => String(box(prefix + (start + i))).replaceAll(",", ""));
const credit = 5945800;
const cases = [
  { name: "2", gifts: [gift(50000)], gross: 50000, excluded: 19000, tax: 6220, donees: 1 },
  {
    name: "3",
    gifts: [
      gift(50000),
      gift(12000, "Cleo"),
      gift(2500, "Church", "charity"),
      gift(25000, "University", "charity"),
    ],
    gross: 77500,
    excluded: 40500,
    tax: 6220,
    donees: 3,
  },
  { name: "4", gifts: [shared], gross: 35000, excluded: 19000, tax: 3000, donees: 1 },
  { name: "10", gifts: [gift(119000)], gross: 119000, excluded: 19000, tax: 248300, donees: 1 },
  {
    name: "13a",
    gifts: [gift(50000), account("Cleo")],
    gross: 55000,
    excluded: 19000,
    tax: 7320,
    donees: 2,
  },
  {
    name: "13b",
    gifts: [account("Alex"), account("Ben"), account("Cleo"), gift(14500, "Cleo")],
    gross: 29500,
    excluded: 14500,
    tax: 2800,
    donees: 3,
  },
];
describe("official 2026 Form 709, examples read from saved PDFs", () => {
  it.each(cases)(
    "$name",
    async ({ name, gifts, gross, excluded, tax, donees }) => {
      const priorGifts = name === "10";
      const married = name === "4";
      const result = await build(
        gifts,
        priorGifts ? { previous: history, addressChanged: false } : married ? { first: "Ivo" } : {},
        married ? couple : base,
      );
      expect(result.stops).toEqual([]);
      expect(result.returns).toHaveLength(married ? 2 : 1);
      expect(blank).toHaveBeenCalledWith({ relativeDir: "federal/709", taxYear: 2026 });
      for (const [index, form] of result.returns.entries()) {
        const box = await read(form.pdfBytes);
        expect(box("f1_1")).toBe(married ? (index ? "Runa" : "Ivo") : "Nora");
        expect(box("f1_3")).toBe(index ? "666010002" : "666010001");
        expect(box("f1_16")).toBe(String(donees));
        expect([box("c1_4"), box("c1_4", 1), box("c1_5"), box("c1_5", 1)]).toEqual([
          priorGifts,
          !priorGifts,
          false,
          priorGifts,
        ]);
        expect([box("c1_6"), box("c1_6", 1), box("c2_1"), box("c2_1", 1)]).toEqual([
          married,
          false,
          false,
          married,
        ]);
        expect([box("c1_7", 1), box("c1_8", 1), box("c3_1", 1), box("c3_2")]).toEqual([
          true,
          true,
          true,
          false,
        ]);
        const charity = name === "3" ? 6000 : 0;
        const taxable = gross - excluded - charity;
        expect(amounts(box, "f6_", 1, 11)).toEqual(
          [gross, excluded, gross - excluded, 0, 0, 0, charity, charity, taxable, 0, taxable].map(
            String,
          ),
        );
        const earlier = priorGifts ? 650000 : 0;
        const used = priorGifts ? 211300 : 0;
        expect(amounts(box, "f1_", 17, 20)).toEqual(
          [
            taxable,
            earlier,
            earlier + taxable,
            tax,
            used,
            tax - used,
            credit,
            used,
            credit - used,
            0,
            credit - used,
            tax - used,
            0,
            tax - used,
            0,
            0,
            0,
            0,
            0,
            0,
          ].map(String),
        );
        const listed =
          name === "3"
            ? [2500, 25000, 50000]
            : name === "13a"
              ? [50000, 5000]
              : name === "13b"
                ? [5000, 5000, 5000, 14500]
                : [gross];
        for (const [row, value] of listed.entries()) {
          const prefix = row * 9;
          expect(box("f3_" + (prefix + 1))).toBe(String(row + 1));
          expect(box("f3_" + (prefix + 6))).toBe("09/10/2026");
          expect(amounts(box, "f3_", prefix + 7, 3)).toEqual([String(value), "", String(value)]);
          expect(box("c3_" + (row * 4 + 4))).toBe(name === "3" && row < 2);
        }
        expect(amounts(box, "f3_", 181, 1)).toEqual([String(gross)]);
        expect(box("f3_" + (listed.length * 9 + 1))).toBe("");
        expect([
          box("f1_37"),
          box("f1_38"),
          box("f1_39"),
          box("f2_1"),
          box("f4_1"),
          box("f5_1"),
          box("f10_2"),
        ]).toEqual(Array(7).fill(""));
        if (priorGifts) {
          expect([box("f7_1"), box("f7_2"), box("f7_6")]).toEqual(["2023", "Kansas City", "2024"]);
          expect(amounts(box, "f7_", 3, 3)).toEqual(["121800", "0", "400000"]);
          expect(amounts(box, "f7_", 8, 3)).toEqual(["89500", "0", "250000"]);
          expect(amounts(box, "f7_", 97, 5)).toEqual(["211300", "0", "650000", "0", "650000"]);
          expect(form.attachment).toMatch(/211,300.*121,800.*89,500/);
        } else expect(box("f7_97")).toBe("");
      }
    },
    30000,
  );
});
it("14c and one spouse's missing answer block all paper before loading a blank", async () => {
  blank.mockClear();
  const due = await build([gift(1129000)], {
    previous: [prior(2024, 13610000), prior(2025, 380000)],
    addressChanged: false,
  });
  expect(due.stops.join()).toContain("40,000");
  expect(due.returns).toEqual([]);
  const missing = await prepareGiftReturns({ ...couple, gifts: [shared] }, { giver: donor }, blank);
  expect(missing.stops.join()).toMatch(/partner/);
  expect(missing.returns).toEqual([]);
  expect(blank).not.toHaveBeenCalled();
});
it("never joins the income registry and skips 13b's safe harbor alternative", async () => {
  expect(FORMS.some((spec) => spec.formId === "form-709")).toBe(false);
  expect(
    (
      await build(
        [account("Alex"), account("Ben"), account("Cleo"), gift(13000, "Cleo")],
        {},
        { ...base, giver: { ...person, trumpTax: false, otherReturn: false } },
      )
    ).answers.map((answer) => answer.required),
  ).toEqual([false]);
});

describe("household paper gate", () => {
  const complete = { ...donor, previous: history, addressChanged: false, donees: [ben] };
  const data = { ...base, gifts: [gift(50000)] };
  it("asks or stops when any required answer is removed, without loading the blank", async () => {
    blank.mockClear();
    const full = { input: data, details: { giver: complete } };
    for (const path of [
      "input",
      "input.giver",
      "input.gifts.0",
      "details.giver",
      "details.giver.donees.0",
      "details.giver.previous.0",
    ]) {
      function at(record: typeof full) {
        return path
          .split(".")
          .reduce(
            (object, part) => object[part] as Record<string, unknown>,
            record as Record<string, unknown>,
          );
      }
      for (const property of Object.keys(at(full))) {
        const copy = structuredClone(full);
        delete at(copy)[property];
        const result = await prepareGiftReturns(copy.input, copy.details, blank);
        expect(result.stops, path + "." + property).not.toEqual([]);
        expect(result.returns).toEqual([]);
      }
    }
    expect(blank).not.toHaveBeenCalled();
  });
  it("keeps the filing answer but holds both PDFs back from an unresolved splitting choice", async () => {
    blank.mockClear();
    const result = await build([gift(50000)], {}, couple);
    expect(result.answers[0]?.required).toBe(true);
    expect(result.stops.join()).toMatch(/split/i);
    expect(result.returns).toEqual([]);
    expect(blank).not.toHaveBeenCalled();
  });
  it("does not issue two donor returns under the same taxpayer number", async () => {
    blank.mockClear();
    const result = await prepareGiftReturns(
      { ...couple, gifts: [shared] },
      { giver: donor, partner: { ...spouse, ssn: "666010001" } },
      blank,
    );
    expect(result.stops.join()).toMatch(/distinct|same/i);
    expect(result.returns).toEqual([]);
    expect(blank).not.toHaveBeenCalled();
  });
  it("will not combine inconsistent individual and charity labels", async () => {
    blank.mockClear();
    const result = await build([gift(50000), gift(25000, "Ben", "charity")]);
    expect(result.stops.join()).toMatch(/charit/i);
    expect(result.returns).toEqual([]);
    expect(blank).not.toHaveBeenCalled();
  });
  it("stops by name before rendering unsupported gifts and ambiguous prior years", async () => {
    blank.mockClear();
    const tests: [Gift[], Partial<DonorDetails>, RegExp][] = [
      [[gift(50000)], { previous: history }, /address/],
      [[gift(50000)], { previous: [prior(1982, 225001)], addressChanged: false }, /1982/],
      [
        [gift(50000)],
        { previous: [prior(2024, 100), prior(2024, 300)], addressChanged: false },
        /one .*row/,
      ],
      [[gift(50000)], { donees: [ben, ben] }, /recipient/],
      [[gift(50000)], { donees: [{ ...ben, skip: true }] }, /skip person/],
      [[gift(50000)], { foreignTax: true }, /foreign/i],
      [[gift(50000)], { restoredExclusion: true }, /restored/i],
      [[gift(50000)], { prepaid: 1 }, /prepayment/],
      [[gift(50000, "Ben", "shares")], {}, /shares/],
      [[gift(50000, "Ben", "529")], {}, /529/],
      [[gift(50000, "Ben", "529")], { spread529: true }, /529/],
      [Array.from({ length: 11 }, () => gift(2000)), {}, /ten gifts/],
    ];
    for (const [gifts, details, expected] of tests) {
      const result = await build(gifts, details);
      expect(result.stops.join()).toMatch(expected);
      expect(result.returns).toEqual([]);
    }
    const running = {
      ...person,
      prior529: [{ child: "Cleo", elected: 95000, year: 2025, filed: true }],
    };
    for (const input of [
      { ...data, giver: running },
      { ...couple, split: true, gifts: data.gifts },
      { ...data, year: 2025 as const, gifts: [{ ...gift(50000), date: "2025-02-01" }] },
    ]) {
      const result = await prepareGiftReturns(input, { giver: donor }, blank);
      expect(result.stops.join()).toMatch(/529|split|2025/);
      expect(result.returns).toEqual([]);
    }
    expect(blank).not.toHaveBeenCalled();
  });
  it("does not publish the first spouse's return if the second has tax due", async () => {
    blank.mockClear();
    const priorDonor = { ...spouse, previous: [prior(2025, 13990000)], addressChanged: true };
    const result = await prepareGiftReturns(
      { ...couple, gifts: [{ ...shared, amount: 2258000 }] },
      { giver: donor, partner: priorDonor },
      blank,
    );
    expect(result.answers.map((answer) => answer.required)).toEqual([true, true]);
    expect(result.stops.join()).toMatch(/partner.*40,000/);
    expect(result.returns).toEqual([]);
    expect(blank).not.toHaveBeenCalled();
  });
  it("fails the household on an unusable blank", async () => {
    const result = await prepareGiftReturns(
      { ...couple, gifts: [shared] },
      { giver: donor, partner: spouse },
      async () => new Uint8Array(),
    );
    expect(result.stops.join()).toMatch(/blank/);
    expect(result.returns).toEqual([]);
  });
});
describe("printed Form 709", () => {
  it("keeps the full address inside the Schedule A box", async () => {
    const result = await build([gift(50000)]);
    const pdf = await PDFDocument.load(result.returns[0]!.pdfBytes);
    const form = pdf.getForm();
    const address = form
      .getFields()
      .find((field) => field.getName().endsWith(".f3_2[0]")) as PDFTextField;
    expect(address.getText()).toContain(ben.address);
    const size = Number(
      address.acroField.getDefaultAppearance()!.split(" Tf")[0]!.split(" ").pop(),
    );
    const width = [...address.getText()!].reduce(
      (total, glyph) => total + form.getDefaultFont().widthOfTextAtSize(glyph, size),
      0,
    );
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(address.acroField.getWidgets()[0]!.getRectangle().width - 3);
  });
  it("draws checkmarks even in print viewers without ZapfDingbats", async () => {
    const result = await build([gift(50000)]);
    const pdf = await PDFDocument.load(result.returns[0]!.pdfBytes);
    const field = pdf
      .getForm()
      .getFields()
      .find((widget) => widget.getName().endsWith(".c1_4[1]")) as PDFCheckBox;
    expect(field.isChecked()).toBe(true);
    const widget = field.acroField.getWidgets()[0]!;
    const normal = widget.getAppearances()!.normal;
    if (!(normal instanceof PDFDict)) throw new Error("Missing appearance states");
    const mark = normal.lookup(widget.getAppearanceState()!);
    if (!(mark instanceof PDFRawStream)) throw new Error("Missing checkmark");
    const drawn = Buffer.from(decodePDFRawStream(mark).decode()).toString("latin1");
    expect(drawn).not.toContain("Tf");
    expect(drawn).toMatch(/ l\s/);
  });
  it("produces ten flat pages and a separate handoff for paper filing by default", async () => {
    const result = await prepareGiftReturns(
      { ...base, gifts: [gift(50000)] },
      { giver: donor },
      blank,
    );
    expect(result.stops).toEqual([]);
    const pdf = await PDFDocument.load(result.returns[0]!.pdfBytes);
    expect(pdf.getPageCount()).toBe(10);
    expect(pdf.getForm().getFields()).toHaveLength(0);
    expect(result.handoff).toMatch(
      /April 15, 2027.*4868.*8892.*Kansas City, MO 64999.*one envelope/,
    );
    expect(result.notice).toMatch(/State gift taxes were not checked/);
  });
});
it("uses each boundary of the 2026 table for lifetime totals", () => {
  // 2026 instructions, Table for Computing Gift Tax, columns A and C.
  const table = [
    [0, 0],
    [10000, 1800],
    [20000, 3800],
    [40000, 8200],
    [60000, 13000],
    [80000, 18200],
    [100000, 23800],
    [150000, 38800],
    [250000, 70800],
    [500000, 155800],
    [750000, 248300],
    [1000000, 345800],
    [15000000, 5945800],
    [15100000, 5985800],
  ] as const;
  for (const [base, expected] of table) expect(giftTax(base), String(base)).toBe(expected);
});
it("lists ten checks to one person once for the donee count and uses deposit dates", async () => {
  const checks = Array.from({ length: 10 }, () => ({
    ...gift(2000, "Ben", "check"),
    deposited: "2026-09-12",
  }));
  const result = await build(checks, {
    extended: true,
    previous: [prior(2024, 0)],
    addressChanged: true,
  });
  expect(result.stops).toEqual([]);
  const box = await read(result.returns[0]!.pdfBytes);
  expect([box("f1_16"), box("c1_3"), box("c1_5")]).toEqual(["1", true, true]);
  expect([box("f3_82"), box("f3_87"), box("f3_91")]).toEqual(["10", "09/12/2026", ""]);
  expect(amounts(box, "f6_", 1, 3)).toEqual(["20000", "19000", "1000"]);
  expect(amounts(box, "f7_", 97, 5)).toEqual(["0", "0", "0", "0", "0"]);
}, 30000);
it("joint ownership preserves half dollars on both returns and allows different prior histories", async () => {
  const source = { ...shared, owner: "joint", amount: 70001 } satisfies Gift;
  const result = await build(
    [source],
    { previous: [...history].reverse(), addressChanged: true },
    couple,
  );
  expect(result.stops).toEqual([]);
  expect(result.returns.map((form) => form.owner)).toEqual(["giver", "partner"]);
  for (const [index, form] of result.returns.entries()) {
    const box = await read(form.pdfBytes);
    expect(box("f3_4")).toMatch(/1\/2 joint/);
    expect(amounts(box, "f3_", 5, 1)).toEqual(["35000.5"]);
    expect(amounts(box, "f1_", 17, 2)).toEqual(["16000.5", index ? "0" : "650000"]);
    expect(amounts(box, "f1_", 22, 1)).toEqual([index ? "3000.1" : "5920.19"]);
    expect(box("f7_1")).toBe(index ? "" : "2023");
  }
}, 30000);
it("accepts a non-electing 529 contribution and a confirmed no to splitting", async () => {
  const result = await build(
    [gift(50000, "Ben", "529")],
    { spread529: false },
    { ...couple, split: false },
  );
  expect(result.stops).toEqual([]);
  expect(result.returns).toHaveLength(1);
  const box = await read(result.returns[0]!.pdfBytes);
  expect([box("c2_1", 1), box("c3_2"), box("f3_4")]).toEqual([true, false, "529 contribution"]);
  expect(amounts(box, "f6_", 11, 1)).toEqual(["31000"]);
}, 30000);
