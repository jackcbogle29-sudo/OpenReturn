/*
 * The law reader's data: one section, or one level of the table of contents, read by
 * Canon's own code from the law files. A citation in any form Canon reads opens its section:
 * "469(g)(1)", "26 CFR § 1.469-5T(a)", "CA 17041(a)", or the block id of a checked quote.
 */
import { lawLibrary } from "../../../canon/src/db/libraryNames";
import { jurisdictionName, jurisdictionOfLawSource } from "../../../canon/src/jurisdiction";
import {
  citationIn,
  parseLawTarget,
  resolvePath,
  sourceOfTarget,
  type LawSource,
  type LawTarget,
} from "../../../canon/src/law/citation";
import { isLawBlockId, lawSourceOfId } from "../../../canon/src/law/lawIds";
import { sectionBlocks, sourceOfFormat } from "../../../canon/src/law/lawRead";
import { readLawSection, type LawSectionPage } from "../../../canon/src/law/lawSection";
import { readLawToc, type LawToc } from "../../../canon/src/law/lawToc";
import { libraryInstalled } from "./libraryDb";

export { isLawBlockId };
export type { LawSource, LawToc };

/** What the law reader shows: a level of the contents, or a section at a citation. */
export type LawPlace =
  { kind: "contents"; source: LawSource; node?: string } | { kind: "section"; citation: string };

export interface LawSectionView extends LawSectionPage {
  /** The first block of the cited subdivision; null when the citation names the whole section. */
  targetBlockId: string | null;
}

/** The place that a typed citation names; null for any other words. */
export function lawPlaceOf(text: string): LawPlace | null {
  const target = parseLawTarget(text);
  if (!target || (target.kind === "block" && !isLawBlockId(target.blockId))) return null;
  return { kind: "section", citation: text.trim() };
}

/** A link in an earlier answer can outlive the library that supplied it. */
async function needLaw(source: LawSource): Promise<void> {
  const id = jurisdictionOfLawSource(source);
  if (await libraryInstalled(lawLibrary(id))) return;
  throw new Error(
    `Include ${jurisdictionName(id)} law on the Reference Library’s law tab to read this passage.`,
  );
}

async function sectionNameOf(target: LawTarget): Promise<string | null> {
  if (target.kind === "block") {
    const source = lawSourceOfId(target.blockId);
    if (!source) return null;
    await needLaw(source);
    const section = await sectionBlocks(target.blockId.split("::").slice(0, 3).join("::"));
    return section ? citationIn(section.source, section.number, []) : null;
  }
  const source = sourceOfTarget(target);
  await needLaw(source);
  return citationIn(source, target.section, []);
}

/** The library a law document belongs to, from its format in the file. */
export const lawSourceOf = (document: { format: string }): LawSource =>
  sourceOfFormat(document.format);

export async function openLawSection(citation: string): Promise<LawSectionView> {
  const target = parseLawTarget(citation);
  const name = target ? await sectionNameOf(target) : null;
  const page = name ? await readLawSection(name) : null;
  if (!target || !page) throw new Error(`The law library has no section ${citation}.`);
  if (target.kind === "block") return { ...page, targetBlockId: target.blockId };
  const inside = target.path.length > 0 ? resolvePath(page.blocks, target.path) : [];
  return { ...page, targetBlockId: inside[0]?.blockId ?? null };
}

export async function openLawContents(source: LawSource, node?: string): Promise<LawToc> {
  await needLaw(source);
  const contents = await readLawToc(source, node);
  if (!contents) throw new Error("This part of the law is not installed, or it is switched off.");
  return contents;
}
