import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it, vi } from "vitest";
import type { LawEntry } from "../../../src/law/lawSidecar";

const dir = mkdtempSync(join(tmpdir(), "canon-texas-"));
process.env.LAW_DB_DIR = dir;
process.env.EMBEDDINGS_MODEL_URL = "http://127.0.0.1:9";
const { ingestLaw } = await import("../../../src/law/ingestLaw");
const { partsSha256 } = await import("../../../src/law/lawSidecar");
const { readLaw } = await import("../../../src/law/lawRead");
const { readLawSection } = await import("../../../src/law/lawSection");
const { readLawToc } = await import("../../../src/law/lawToc");
const { searchLaw } = await import("../../../src/law/lawSearch");
const { sha256 } = await import("../../../src/refdocs/fetchSource");
const { statuteTitleOf } = await import("../../../src/workflows/statute");
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Hand-cut from the four Texas Legislative Council pages. Shortened text and markup.
const pages = {
  "CN.16.htm": `<p class="center">THE TEXAS CONSTITUTION</p>
 <p class="center">ARTICLE 16. GENERAL PROVISIONS</p>
 <p><a>Sec. 14. CIVIL OFFICERS; RESIDENCE; LOCATION OF OFFICES.</a> All civil officers shall reside</p>
 <p><a>Sec. 15. SEPARATE AND COMMUNITY PROPERTY OF SPOUSES.</a> All property ... shall be the separate property of that spouse</p>
 <p class="left">(Feb. 15, 1876. Amended Nov. 2, 1948, Nov. 4, 1980, Nov. 3, 1987, and Nov. 2, 1999.)</p>
 <p><a>Sec. 16. CORPORATIONS WITH BANKING AND DISCOUNTING PRIVILEGES.</a> (a) The Legislature shall</p>`,
  "FA.2.htm": `<p class="center">CHAPTER 2. THE MARRIAGE RELATIONSHIP</p>
 <p class="center">SUBCHAPTER E. MARRIAGE WITHOUT FORMALITIES</p>
 <p><a>Sec. 2.404. RECORDING OF CERTIFICATE OR DECLARATION OF INFORMAL MARRIAGE.</a> (a) The county clerk shall:</p>
 <p>(1) determine that all necessary information is recorded</p>
 <p>(2) administer the oath to each party to the declaration;</p>
 <p>(a-1) On the proper execution of the declaration, the clerk may:</p>
 <p>(1) prepare a certificate of informal marriage;</p>
 <p>(b) The county clerk may not certify the declaration</p>
 <p class="left">Added by Acts 1997, 75th Leg., ch. 7, Sec. 1, eff. April 17, 1997.</p>
 <p class="left">Amended by:</p>
 <p>Acts 2009, 81st Leg., R.S., Ch. 978 (H.B. 3666), Sec. 9, eff. September 1, 2009.</p>`,
  "FA.3.htm": `<p class="center">CHAPTER 3. MARITAL PROPERTY RIGHTS AND LIABILITIES</p>
 <p class="center">SUBCHAPTER B. MANAGEMENT, CONTROL, AND DISPOSITION OF MARITAL PROPERTY</p>
 <p><a>Sec. 3.102. MANAGING COMMUNITY PROPERTY.</a> (a) During marriage, each spouse has the sole management</p>
 <p>(1) personal earnings;</p><p>(2) revenue from separate property;</p>`,
  "FA.4.htm": `<p class="center">CHAPTER 4. PREMARITAL AND MARITAL PROPERTY AGREEMENTS</p>
 <p><a>Sec. 4.104. FORMALITIES.</a> A partition or exchange agreement ... must be in writing and signed by both parties.</p>`,
};

function fixture(overrides: Partial<typeof pages> = {}): LawEntry {
  const files = Object.entries({ ...pages, ...overrides }).map(([file, html]) => {
    const bytes = Buffer.from(html);
    writeFileSync(join(dir, file), bytes);
    return { file, sourceUrl: "https://example.test/" + file, sha256: sha256(bytes) };
  });
  return {
    sidecar: {
      docId: "tx-law-2025",
      title: "Texas",
      publisher: "Texas Legislative Council",
      taxYear: 2025,
      format: "txhtml",
      releasePoint: "2026-12-31",
      published: null,
      sourceUrl: null,
      files,
      sha256: partsSha256(files),
    },
    sidecarPath: join(dir, "law.meta.json"),
    zipPath: join(dir, "law.zip"),
    zipRelPath: "law.zip",
  };
}

const file = join(dir, "tx.db");

it("rejects the first changed download before creating a database, with both full hashes", async () => {
  const entry = fixture();
  const [first] = entry.sidecar.files;
  rmSync(join(dir, first.file));
  const newer = Buffer.from("new revision");
  vi.stubGlobal("fetch", async () => new Response(newer));
  try {
    const error = await ingestLaw(entry).catch((err: Error) => err.message);
    for (const word of [first.file, first.sha256, sha256(newer), "sidecar"])
      expect(error).toContain(word);
    expect(error).toContain("law fetch --jurisdiction TX");
    expect(existsSync(file)).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  ["ch3-subchapter-b", "3.102", "Tex. Fam. Code § 3.102"],
  ["art16", "15", "Tex. Const. art. XVI, § 15"],
])("shows the printed number in %s and opens its full citation", async (node, number, citation) => {
  await ingestLaw(fixture());
  const child = (await readLawToc("texas", node))!.children[0];
  expect(child).toMatchObject({ kind: "section", number, citation });
  if (child.kind !== "section") throw new Error("Expected a section");
  const page = await readLawSection(child.citation);
  expect(page?.section).toMatchObject({ number, citation });
  expect((await readLaw(page!.section.citation))?.citation).toBe(citation);
});

it.each([
  ["1-a", "1-b"],
  ["1-1", "1-2"],
])("cites (%s) and (%s) separately from (1) and (2) when (a) splits", async (first, second) => {
  const changed = pages["FA.3.htm"].replace(
    "<p>(2)",
    `<p>(${first}) inserted one;</p><p>(${second}) inserted two;</p><p>(2)` +
      " Long text.".repeat(120),
  );
  await ingestLaw(fixture({ "FA.3.htm": changed }));
  expect((await readLaw("TX 3.102(a)(1)"))!.blocks[0].text).not.toContain("inserted");
  for (const [mark, word] of [
    [first, "one"],
    [second, "two"],
  ]) {
    const inserted = await readLaw(`TX 3.102(a)(${mark})`);
    expect(inserted?.blocks[0]).toMatchObject({
      citation: `Tex. Fam. Code § 3.102(a)(${mark})`,
      text: `(${mark}) inserted ${word};`,
    });
  }
  expect((await readLaw("TX 3.102(a)(2)"))?.blocks[0].citation).toBe(
    "Tex. Fam. Code § 3.102(a)(2)",
  );
});

it("keeps separate cites for (a-1) and (a)(1), even when the parent splits", async () => {
  const long = pages["FA.2.htm"].replace("recorded", "recorded. " + "Long paragraph. ".repeat(90));
  await ingestLaw(fixture({ "FA.2.htm": long }));
  const child = await readLaw("TX 2.404(a)(1)");
  const inserted = await readLaw("TX 2.404(a-1)");
  expect(child!.blocks[0].blockId).toBe("tx-law-2025::sec::fam-2.404::a-1");
  expect(inserted!.blocks[0].blockId).not.toBe(child!.blocks[0].blockId);
  expect(inserted!.blocks[0].citation).toBe("Tex. Fam. Code § 2.404(a-1)");
  expect(inserted!.blocks[0].text).toContain("prepare a certificate");
  expect((await readLaw("TX 2.404(b)"))!.blocks[0].text).toContain("may not certify");
});

it("keeps the latest history in headings, not the last paragraph, and limits Article XVI to § 15", async () => {
  await ingestLaw(fixture());
  const part = await readLaw("TX 2.404(a-1)(1)");
  expect(part?.sectionHeading).toContain("September 1, 2009");
  expect((await readLaw("TX 2.404"))!.blocks.map((block) => block.text).join(" ")).not.toMatch(
    /Acts|Amended by/,
  );
  const page = await readLawSection("Tex. Const. art. 16, § 15");
  expect(page?.section.citation).toBe("Tex. Const. art. XVI, § 15");
  expect(page?.section.heading).toContain("Nov. 2, 1999");
  expect(page?.section.breadcrumbs.at(-1)?.heading).toContain("only Section 15");
  expect(page?.blocks[0].blockId).toBe("tx-law-2025::sec::const-16.15::text");
  expect(page?.blocks[0].text).not.toMatch(/Amended|1999|officers|Legislature/);
  const article = page!.section.breadcrumbs.at(-1)!;
  expect((await readLawToc("texas", article.node))?.children).toEqual([
    expect.objectContaining({ citation: page!.section.citation }),
  ]);
});

it("returns a Texas hit with a readable citation and never searches Texas by default", async () => {
  await ingestLaw(fixture());
  const opts = { query: "revenue from separate property", mode: "fts" as const };
  const hits = await searchLaw({ ...opts, jurisdictions: ["TX"] });
  expect(hits[0]).toMatchObject({ source: "texas", citation: "Tex. Fam. Code § 3.102(a)" });
  expect(statuteTitleOf(hits[0].blockId)).toContain("Texas");
  expect((await readLaw(hits[0].citation))?.blocks[0].blockId).toBe(hits[0].blockId);
  await expect(searchLaw(opts)).rejects.toThrow(/federal/);
});

it("fails on a missing section of the Constitution and on repeated section numbers", async () => {
  await expect(
    ingestLaw(fixture({ "CN.16.htm": pages["CN.16.htm"].replace("Sec. 15.", "Sec. 17.") })),
  ).rejects.toThrow(/15/);
  await expect(
    ingestLaw(
      fixture({ "FA.3.htm": pages["FA.3.htm"] + "<p><a>Sec. 3.102. SAME.</a> Other text</p>" }),
    ),
  ).rejects.toThrow(/duplicate.*3\.102/);
});

it("preserves UTF-8 punctuation and normalizes hard spaces in the body", async () => {
  const marked = pages["FA.3.htm"].replace("personal earnings", "“personal&nbsp;earnings”");
  await ingestLaw(fixture({ "FA.3.htm": marked }));
  expect((await readLaw("TX 3.102(a)"))?.blocks[0].text).toContain("“personal earnings”");
});

it("does not discard a paragraph it cannot identify after a history note", async () => {
  const changed = pages["FA.2.htm"] + "<p>Further text.</p>";
  await expect(ingestLaw(fixture({ "FA.2.htm": changed }))).rejects.toThrow(/history/);
});

it("rechecks saved pages even on a sha skip, retains the database and restores a removed page", async () => {
  const entry = fixture();
  await ingestLaw(entry);
  const before = sha256(readFileSync(file));
  const page = join(dir, "FA.4.htm");
  const changed = Buffer.from(pages["FA.4.htm"] + "!");
  writeFileSync(page, changed);
  const error = await ingestLaw(entry).catch((err: Error) => err.message);
  for (const word of ["FA.4.htm", entry.sidecar.files[3].sha256, sha256(changed), "sidecar"])
    expect(error).toContain(word);
  expect(error).toContain("law fetch --jurisdiction TX");
  expect(sha256(readFileSync(file))).toBe(before);
  rmSync(page);
  expect((await ingestLaw(entry)).skipped).toBe(true);
  expect(readFileSync(page, "utf8")).toEqual(pages["FA.4.htm"]);
});
