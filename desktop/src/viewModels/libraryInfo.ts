/* What the law tab, status bar and Settings say about the same files. */
import corpusManifest from "../../../canon/seed/corpus.manifest.json";
import {
  jurisdictionName,
  jurisdictionOfLawSource,
  lawSourcesOf,
} from "../../../canon/src/jurisdiction";
import type { LawSource } from "../canonHost/lawReader";
import { LAWS, LIBRARIES, type Law } from "../core/lawLibraries";
import type { CorpusStatus, LibraryStatus } from "../kernel/types";

const SOURCE_TITLE: Partial<Record<LawSource, string>> = {
  statute: "Internal Revenue Code",
  regulations: "Treasury Regulations",
  california: "California Revenue and Taxation Code",
};

export const sourceTitle = (source: LawSource) =>
  SOURCE_TITLE[source] ?? `${jurisdictionName(jurisdictionOfLawSource(source))} law`;

/** The release name when the file is the published one, else the date it was built here. */
function installedVersion(file: LibraryStatus, release: Law["release"]): string {
  if (release?.sizeBytes === file.sizeBytes) return release.version;
  const day = file.lastIngested?.slice(0, 10);
  return day ? `Built here on ${day}` : "Built here";
}

function describe(file: LibraryStatus, included: Law[], managed: boolean) {
  const law = LAWS.find(({ library }) => library === file.library);
  const available = file.exists && file.docCount > 0;
  const release = law ? law.release : corpusManifest;
  const missing = release ? "Not on this computer." : "Not published yet.";
  const unreadable = release
    ? "This file can’t be read."
    : "This file can’t be read. Not published yet.";
  const titles = law ? lawSourcesOf([law.id]).map(sourceTitle) : [];
  const shortName = law ? `${law.name} law` : "Instructions";
  return {
    ...file,
    shortName,
    longName: law
      ? [...new Set(titles)].filter((title) => title !== shortName).join(" and ")
      : "IRS and FTB forms, instructions and publications",
    on: law ? included.includes(law) : available,
    optional: !!law,
    available,
    version: available ? installedVersion(file, release) : file.exists ? unreadable : missing,
    canInstall: managed && (available || !!release),
    command:
      !managed && !available && release && law
        ? `npm run corpus -- law fetch --jurisdiction ${law.id}${file.exists ? " --force" : ""}`
        : null,
  };
}

export type LibraryFile = ReturnType<typeof describe>;

export function librariesOf(status: CorpusStatus | null, included: Law[]): LibraryFile[] {
  return LIBRARIES.flatMap((name) => {
    const file = status?.libraries?.find(({ library }) => library === name);
    return file ? [describe(file, included, status?.managed === true)] : [];
  });
}
