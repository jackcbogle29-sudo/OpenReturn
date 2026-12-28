import {
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFName,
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
    expect(amounts(box, "f3_", 5, 1)).toEqual(["35000.50"]);
    expect(amounts(box, "f1_", 17, 2)).toEqual(["16000.50", index ? "0" : "650000"]);
    expect(amounts(box, "f1_", 22, 1)).toEqual([index ? "3000.10" : "5920.19"]);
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

describe("Form 709 paper review", () => {
  const own = gift(60000, "Cleo");
  const church = { ...gift(100, "Church", "charity"), owner: "joint" } satisfies Gift;
  const alias = {
    ...ben,
    label: "Benjamin",
    name: "BEN  Example",
    address: ben.address.toLowerCase(),
  };
  const long = {
    ...ben,
    name: "Alexandra Bea Example-Fernández",
    address: "7428 South Summer Shadow Avenue, Example City, CA 00000",
    relationship: "Daughter-in-law",
  };

  describe.each(["married", "changed"] as const)("inactive spouse, %s", (household) => {
    const details = { married: true };
    it.each([
      { scenario: "absent partner", partner: undefined },
      { scenario: "missing status", partner: {} },
      { scenario: "deceased spouse", partner: { status: "died" as const } },
    ])("asks before printing No with $scenario", async ({ partner }) => {
      const home = partner ? { ...base, household, partner } : { ...base, household };
      blank.mockClear();
      const pending = await build([own], details, home);
      expect(pending.answers).toMatchObject([
        { required: true },
        { required: false, questions: [], stops: [] },
      ]);
      expect(pending.stops.join()).toMatch(/split/i);
      expect(pending.returns).toEqual([]);
      expect(blank).not.toHaveBeenCalled();

      const no = await build([own], details, { ...home, split: false });
      expect(no.stops).toEqual([]);
      expect(no.returns.map((form) => form.owner)).toEqual(["giver"]);
      const box = await read(no.returns[0]!.pdfBytes);
      expect([box("c2_1"), box("c2_1", 1), box("f6_11")]).toEqual([false, true, "41,000"]);
    });

    it("prints No without asking when the other spouse is a nonresident noncitizen", async () => {
      const partner = { status: "nonresident noncitizen" as const };
      const result = await build([own], details, { ...base, household, partner });
      expect(result.stops).toEqual([]);
      expect(result.returns.map((form) => form.owner)).toEqual(["giver"]);
      const box = await read(result.returns[0]!.pdfBytes);
      expect([box("c2_1"), box("c2_1", 1), box("f6_11")]).toEqual([false, true, "41,000"]);
    });
  });

  it.each(["joint charity", "married during the year"])(
    "waits for the election beside %s",
    async (situation) => {
      const changed = situation === "married during the year";
      const home = changed ? { ...couple, household: "changed" as const } : couple;
      const gifts = changed ? [own] : [own, church];
      blank.mockClear();
      const pending = await build(gifts, { married: true }, home);
      expect(pending.stops.join()).toMatch(/split/i);
      expect(pending.returns).toEqual([]);
      expect(blank).not.toHaveBeenCalled();
      const no = await build(gifts, { married: true }, { ...home, split: false });
      expect(no.stops).toEqual([]);
      const box = await read(no.returns[0]!.pdfBytes);
      expect([box("c2_1"), box("c2_1", 1), box("f6_11")]).toEqual([false, true, "41,000"]);
      const yes = await build(gifts, { married: true }, { ...home, split: true });
      expect(yes.stops.join()).toMatch(/split/i);
      expect(yes.returns).toEqual([]);
    },
  );

  it.each([25000, 15000])(
    "checks two labels for one name and address at %i dollars each",
    async (value) => {
      blank.mockClear();
      const result = await build([gift(value), gift(value, "Benjamin")], { donees: [ben, alias] });
      expect(result.stops.join()).toMatch(/same name and address/i);
      expect(result.returns).toEqual([]);
      expect(blank).not.toHaveBeenCalled();
    },
  );

  it("holds both spouses' paper on a duplicate but allows different names at one address", async () => {
    const gifts = [shared, { ...shared, to: ["Cleo"] }];
    const result = await prepareGiftReturns(
      { ...couple, gifts },
      {
        giver: donor,
        partner: { ...spouse, donees: [ben, { ...alias, label: "Cleo" }] },
      },
      blank,
    );
    expect(result.stops.join()).toMatch(/partner.*same name and address/i);
    expect(result.returns).toEqual([]);
    const distinct = await build([gift(25000), gift(25000, "Cleo")]);
    expect(distinct.stops).toEqual([]);
    const box = await read(distinct.returns[0]!.pdfBytes);
    expect([box("f1_16"), box("f6_2"), box("f6_11")]).toEqual(["2", "38,000", "12,000"]);
  });

  it("keeps both lines of the donee and relationship inside their boxes at 6 points or more", async () => {
    const result = await build([gift(50000)], { donees: [long] });
    expect(result.stops).toEqual([]);
    const pdf = await PDFDocument.load(result.returns[0]!.pdfBytes);
    const form = pdf.getForm();
    const font = form.getDefaultFont();
    for (const field of form.getFields()) {
      if (!(field instanceof PDFTextField) || !field.getText() || field.isReadOnly()) continue;
      const text = field.getText()!;
      const lines = text.split(/\r?\n/);
      const size = Number(field.acroField.getDefaultAppearance()?.match(/([\d.]+)\s+Tf/)?.[1]);
      expect(size, field.getName()).toBeGreaterThanOrEqual(6);
      const box = field.acroField.getWidgets()[0]!.getRectangle();
      for (const line of lines) {
        const width = [...line].reduce(
          (sum, glyph) => sum + font.widthOfTextAtSize(glyph, size),
          0,
        );
        expect(width, field.getName()).toBeLessThanOrEqual(box.width - 3);
      }
      if (/\.f3_[23]\[0\]$/.test(field.getName())) {
        expect(field.isMultiline()).toBe(true);
        expect(lines).toHaveLength(2);
        expect(font.heightAtSize(size) * 1.2 * lines.length).toBeLessThanOrEqual(box.height - 3);
        expect(text.replace(/-\n/g, "-").replace(/\n/g, " ")).toBe(
          field.getName().endsWith("f3_2[0]") ? long.name + ", " + long.address : long.relationship,
        );
      }
    }
  });

  it("draws both lines of the name and relationship on the flattened Schedule A", async () => {
    const result = await prepareGiftReturns(
      { ...base, gifts: [gift(50000)] },
      { giver: { ...donor, donees: [long] } },
      blank,
    );
    expect(result.stops).toEqual([]);
    const pdf = await PDFDocument.load(result.returns[0]!.pdfBytes);
    const objects = pdf.getPage(2).node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
    const streams = objects.keys().map((key) => {
      const stream = objects.lookup(key);
      if (!(stream instanceof PDFRawStream)) throw new Error("Missing Schedule A appearance");
      return Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
    });
    for (const word of ["Alexandra", "Daughter"]) {
      const drawn = streams.find((stream) =>
        stream.includes(Buffer.from(word).toString("hex").toUpperCase()),
      )!;
      const size = Number(drawn.match(/([\d.]+)\s+Tf/)?.[1]);
      expect(size).toBeGreaterThanOrEqual(6);
      const baselines = [...drawn.matchAll(/([\d.-]+) Tm/g)].map((match) => Number(match[1]));
      expect(baselines).toHaveLength(2);
      expect(baselines[0]! + size * 0.72).toBeLessThan(17);
      expect(baselines[1]! - size * 0.21).toBeGreaterThan(1);
    }
  });

  it.each(["name", "relationship", "street"])(
    "stops both returns for a %s that cannot fit",
    async (field) => {
      const huge = "W".repeat(160);
      const fields =
        field === "street" ? { street: huge } : { donees: [{ ...ben, [field]: huge }] };
      const result = await build([shared], fields, couple);
      expect(result.stops.join()).toMatch(/fit.*6|6.*fit/i);
      expect(result.returns).toEqual([]);
      expect(result.handoff).toBeUndefined();
    },
  );

  it("refuses unsupported letters instead of printing a question mark on either return", async () => {
    for (const fields of [
      { last: "Nguyễn" },
      { donees: [{ ...ben, name: "Nguyễn" }] },
      {
        previous: [{ ...prior(2024, 0), office: "東京" }],
        addressChanged: false,
      },
    ]) {
      const result = await build([shared], fields, couple);
      expect(result.stops.join()).toMatch(/letter|character|font/i);
      expect(result.returns).toEqual([]);
    }
    const supported = await build([gift(50000)], { first: "Jose\u0301" });
    expect(supported.stops).toEqual([]);
    expect((await read(supported.returns[0]!.pdfBytes))("f1_1")).toBe("José");
  });

  it("prints cents, including the final zero, with matching taxable gifts and tax", async () => {
    const result = await build([gift(25005.5)]);
    const box = await read(result.returns[0]!.pdfBytes);
    expect([box("f3_5"), box("f3_7"), box("f3_9"), box("f3_181"), box("f6_1")]).toEqual(
      Array(5).fill("25,005.50"),
    );
    expect([box("f6_2"), box("f6_11"), box("f1_17"), box("f1_20")]).toEqual([
      "19,000",
      "6,005.50",
      "6,005.50",
      "1,080.99",
    ]);
  });

  it("conserves an odd cent across four shares and carries each printed sum to Part II", async () => {
    const result = await build(
      [{ ...shared, amount: 1000000.33, to: ["Ben", "Cleo"] }],
      {},
      couple,
    );
    expect(result.stops).toEqual([]);
    expect(result.returns).toHaveLength(2);
    const values = [];
    for (const { pdfBytes } of result.returns) {
      const box = await read(pdfBytes);
      const pair = [box("f3_9"), box("f3_18")];
      values.push(...pair);
      const extra = pair.includes("250,000.09");
      const gross = extra ? "500,000.17" : "500,000.16";
      const taxable = extra ? "462,000.17" : "462,000.16";
      expect([box("f3_181"), box("f6_1"), box("f6_2"), box("f6_11"), box("f1_17")]).toEqual([
        gross,
        gross,
        "38,000",
        taxable,
        taxable,
      ]);
    }
    expect(values.sort()).toEqual(["250,000.08", "250,000.08", "250,000.08", "250,000.09"]);
  });

  it("decides filing on exact halves even when one printed share lands on the threshold", async () => {
    const result = await build([{ ...shared, amount: 38000.01 }], {}, couple);
    expect(result.answers.map((answer) => answer.required)).toEqual([true, true]);
    const pairs = await Promise.all(
      result.returns.map(async ({ pdfBytes }) => {
        const box = await read(pdfBytes);
        return [box("f3_9"), box("f6_2"), box("f6_11")];
      }),
    );
    expect(pairs).toEqual(
      expect.arrayContaining([
        ["19,000.01", "19,000", "0.01"],
        ["19,000", "19,000", "0"],
      ]),
    );
  });

  it("keeps the decimal point in a thirteen-character Schedule A total", async () => {
    const result = await build([gift(5500000.5), gift(5500000.5), gift(21000.5)]);
    expect(result.stops).toEqual([]);
    const box = await read(result.returns[0]!.pdfBytes);
    expect([box("f3_181"), box("f6_1"), box("f6_11")]).toEqual([
      "11,021,001.50",
      "11,021,001.50",
      "11,002,001.50",
    ]);
  });
});

it("balances repeated odd cents for each donor and keeps every transfer intact", async () => {
  const entry = { ...shared, amount: 21000.01, owner: "joint" } satisfies Gift;
  const result = await build([entry, entry], {}, couple);
  expect(result.stops).toEqual([]);
  expect(result.returns).toHaveLength(2);
  const rows = [];
  for (const { pdfBytes } of result.returns) {
    const box = await read(pdfBytes);
    rows.push([box("f3_9"), box("f3_18")]);
    expect([box("f3_181"), box("f6_11"), box("f1_17")]).toEqual([
      "21,000.01",
      "2,000.01",
      "2,000.01",
    ]);
  }
  for (const index of [0, 1])
    expect(rows.map((pair) => pair[index]).sort()).toEqual(["10,500", "10,500.01"]);
});

it("rotates four indivisible cents through two recipients and both owners", async () => {
  const entry = { ...shared, to: ["Ben", "Cleo"], amount: 40000.01 };
  const result = await build(Array(4).fill(entry), {}, couple);
  expect(result.stops).toEqual([]);
  expect(result.returns).toHaveLength(2);
  const extra = [0, 0, 0, 0];
  for (const { pdfBytes } of result.returns) {
    const box = await read(pdfBytes);
    for (const offset of [9, 18]) {
      const shares = extra.map((_, index) => {
        const share = box("f3_" + (offset + index * 18));
        if (share === "10,000.01") extra[index] = extra[index]! + 1;
        return share;
      });
      expect(shares.sort()).toEqual(["10,000", "10,000", "10,000", "10,000.01"]);
    }
    expect([box("f3_181"), box("f6_11")]).toEqual(["80,000.02", "42,000.02"]);
  }
  expect(extra).toEqual([1, 1, 1, 1]);
});

it("preserves both shares when a later marriage changes the first recipient's label", async () => {
  const before = { ...gift(50000.01), to: ["Ben", "Alex"] };
  const after = { ...gift(1, "Benny", "spouse"), date: "2026-10-02", marriedThen: true };
  const result = await build(
    [before, after, { ...after, to: ["Ben"], date: "2026-11-02" }],
    { married: true, donees: [donee("Benny"), donee("Alex")] },
    { ...couple, household: "changed", split: false },
  );
  expect(result.stops).toEqual([]);
  const box = await read(result.returns[0]!.pdfBytes);
  expect([box("f3_9"), box("f3_18")].sort()).toEqual(["25,000", "25,000.01"]);
  expect([box("f3_181"), box("f6_11")]).toEqual(["50,000.01", "12,000.01"]);
});

it("stops when spouse labels collapse both recipients of a single transfer", async () => {
  const before = { ...gift(50000.01), to: ["Ben", "Benny"] };
  const after = { ...gift(1, "Benny", "spouse"), date: "2026-10-02", marriedThen: true };
  const result = await build(
    [before, after, { ...after, to: ["Ben"], date: "2026-11-02" }],
    { married: true, donees: [donee("Benny")] },
    { ...couple, household: "changed", split: false },
  );
  expect(result.stops.join()).toMatch(/distinct recipients/i);
  expect(result.returns).toEqual([]);
});

it("adds both recipients' shares for one giver's ordinary odd-cent transfer", async () => {
  const result = await build([{ ...gift(50000.01), to: ["Ben", "Alex"] }]);
  expect(result.stops).toEqual([]);
  const box = await read(result.returns[0]!.pdfBytes);
  expect([box("f3_181"), box("f6_2"), box("f6_11"), box("f1_20")]).toEqual([
    "50,000.01",
    "38,000",
    "12,000.01",
    "2,200",
  ]);
});
