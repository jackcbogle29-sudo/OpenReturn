import { load } from "cheerio";
import type { ParsedDoc } from "../refdocs/parse";
import { layoutRegSection } from "./ecfrUnits";
import { assertUnique, openRow, type RowState, type SectionRow } from "./lawRows";
import { texasCitationOf } from "./texasCitation";
import { TEXAS_SCHEME, texasEntry } from "./texasDesignators";
import { createSink } from "./textSink";
import { sectionBlocks, type SectionInfo } from "./unitBlocks";
import type { UnitNode } from "./unitTree";
import { squash } from "./uslmText";

/** One source and one ranking. Only § 15 of the Constitution, whole chapters of the Family Code. */
const TEXAS_SCOPE = [
  { file: "CN.16.htm", article: 16, section: "15" },
  { file: "FA.2.htm", chapter: 2 },
  { file: "FA.3.htm", chapter: 3 },
  { file: "FA.4.htm", chapter: 4 },
] as const;
type Page = (typeof TEXAS_SCOPE)[number];

interface Stats {
  sections: Record<string, number>;
  /** History paragraphs, including the "Amended by:" labels. */
  notes: number;
  unplaced: number;
}

interface State extends RowState {
  laidOut: Array<{ info: SectionInfo; root: UnitNode }>;
  stats: Stats;
}

interface Paragraph {
  text: string;
  heading: string;
  center: boolean;
}

export function parseTexas(files: Array<{ file: string; data: Uint8Array }>, docId: string) {
  const state: State = {
    docId,
    sink: createSink(),
    sections: [],
    sectionIds: new Set(),
    laidOut: [],
    stats: { sections: {}, notes: 0, unplaced: 0 },
  };
  if (files.length !== TEXAS_SCOPE.length) throw new Error("Texas: expected all four pages");
  for (const page of TEXAS_SCOPE) {
    const part = files.find(({ file }) => file === page.file);
    if (!part) throw new Error("Texas: missing " + page.file);
    const html = new TextDecoder("utf-8", { fatal: true }).decode(part.data);
    addPage(state, page, paragraphs(html));
  }
  const canonicalText = state.sink.text();
  const laidOut = { text: canonicalText, refsIn: state.sink.refsIn };
  const blocks: ParsedDoc["blocks"] = [];
  for (const { info, root } of state.laidOut)
    blocks.push(...sectionBlocks(info, root, laidOut, blocks.length));
  assertUnique(
    "block id",
    blocks.map((block) => block.blockId),
  );
  return { canonicalText, sections: state.sections, blocks, stats: state.stats };
}

/*
 * Empty paragraph anchors serve navigation. A section's first link holds
 * its number and title. Ordinary links inside the body keep their text.
 */
function paragraphs(html: string): Paragraph[] {
  const dom = load(html);
  const rows: Paragraph[] = [];
  for (const node of dom("body p").toArray()) {
    const paragraph = dom(node);
    const text = squash(paragraph.text());
    if (!text) continue;
    const heading = text.startsWith("Sec. ") ? squash(paragraph.children("a").first().text()) : "";
    if (text.startsWith("Sec. ") && (!heading || !text.startsWith(heading)))
      throw new Error("Texas: unrecognized section heading " + text.slice(0, 60));
    rows.push({ text, heading, center: paragraph.hasClass("center") });
  }
  dom("body p").remove();
  if (squash(dom("body").text())) throw new Error("Texas: text outside paragraphs");
  return rows;
}

function addPage(state: State, page: Page, rows: Paragraph[]): void {
  const article = "article" in page;
  const label = article ? "ARTICLE " + page.article : "CHAPTER " + page.chapter;
  const at = rows.findIndex((row) => row.center && row.text.startsWith(label + "."));
  if (at < 0 || rows.slice(0, at).some((row) => !row.center))
    throw new Error("Texas: expected " + label);
  const title = rows
    .slice(0, at + 1)
    .map((row) => row.text)
    .join(" › ");
  const note = article ? " (only Section " + page.section + " is in the library)" : "";
  const group = openRow(
    state,
    article ? "art" + page.article : "ch" + page.chapter,
    title + note,
    null,
  );
  let parent = group;
  state.stats.sections[label] = 0;
  for (let i = at + 1; i < rows.length;) {
    const row = rows[i++];
    if (!article && row.center && row.text.startsWith("SUBCHAPTER ")) {
      parent.charEnd = state.sink.length();
      const slug = group.headingSlug + "-" + row.text.split(".")[0].toLowerCase().replace(" ", "-");
      parent = openRow(state, slug, row.text, group.sectionId);
      continue;
    }
    const head = /^Sec\. ([\w.-]+)\. (.+)$/.exec(row.heading);
    if (!head) throw new Error("Texas: expected section at " + row.text.slice(0, 60));
    const start = i;
    while (i < rows.length && !rows[i].heading && (article || !rows[i].center)) i++;
    const number = head[1];
    if (article && number !== page.section) continue;
    if (!article && !number.startsWith(page.chapter + "."))
      throw new Error("Texas: wrong chapter for " + number);
    const key = article ? "const-" + page.article + "." + number : "fam-" + number;
    const lines = [
      row.text.slice(row.heading.length).trim(),
      ...rows.slice(start, i).map((row) => row.text),
    ].filter(Boolean);
    addSection(state, parent, key, head[2], lines);
    state.stats.sections[label]++;
  }
  if (!state.stats.sections[label]) throw new Error("Texas: missing sections in " + label + note);
  parent.charEnd = group.charEnd = state.sink.length();
}

function addSection(
  state: State,
  parent: SectionRow,
  key: string,
  title: string,
  lines: string[],
): void {
  if (state.sectionIds.has(state.docId + "::sec::" + key))
    throw new Error("Texas: duplicate section " + key);
  /*
   * A numbered paragraph reporting repeal is itself citable. Only trailing
   * history paragraphs are notes. The heading keeps the latest note.
   */
  const historyLine = /^(?:Added by Acts |Amended by:|Acts \d{4},|\([A-Z][a-z]+\.? \d+, \d{4})/;
  const firstNote = lines.findIndex((text) => historyLine.test(text));
  const notes = firstNote < 0 ? [] : lines.splice(firstNote);
  if (notes.some((text) => !historyLine.test(text)))
    throw new Error("Texas: unexpected text after history for " + key);
  state.stats.notes += notes.length;
  const last = notes.at(-1);
  const history = last && !last.startsWith("(") ? "(" + last + ")" : last;
  const cite = (path: string[]) => texasCitationOf(key, path);
  const heading = [cite([]), title, history].filter(Boolean).join(" ");
  const row = openRow(state, key, heading, parent.sectionId);
  const { root, unplaced } = layoutRegSection(lines.map(texasEntry), state.sink, TEXAS_SCHEME);
  if (!root) throw new Error("Texas: no text for " + key);
  row.charEnd = state.sink.length();
  state.stats.unplaced += unplaced.length;
  const info = { sectionId: row.sectionId, number: key, catchline: title, cite, packFlat: true };
  state.laidOut.push({ info, root });
}
