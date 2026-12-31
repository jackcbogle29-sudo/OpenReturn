/* Canon owns the list of laws. A release is optional: a person can build a file here. */
import manifest from "../../../canon/seed/law.manifest.json";
import { lawLibrary, type LawLibrary } from "../../../canon/src/db/libraryNames";
import {
  ALL_JURISDICTIONS,
  jurisdictionName,
  type Jurisdiction,
} from "../../../canon/src/jurisdiction";
import type { CorpusLibrary, CorpusStatus } from "../kernel/types";

/** The jurisdictions with instructions in corpus.db, also searched without a law file. */
const INSTRUCTIONS: Partial<Record<Jurisdiction, string>> = { federal: "IRS", CA: "FTB" };

export function lawLibraries(
  registry: readonly { id: Jurisdiction; name: string }[],
  releases: Pick<typeof manifest, "version" | "files">,
) {
  return registry.map(({ id, name }) => {
    const release = releases.files.find((item) => item.jurisdiction === id);
    return {
      id,
      library: lawLibrary(id),
      name: name[0].toUpperCase() + name.slice(1),
      publisher: INSTRUCTIONS[id],
      release:
        release?.url && /^[a-f0-9]{64}$/.test(release.sha256)
          ? { version: releases.version, sizeBytes: release.sizeBytes }
          : null,
    };
  });
}

export const LAWS = lawLibraries(
  ALL_JURISDICTIONS.map((id) => ({ id, name: jurisdictionName(id) })),
  manifest,
);
export const LIBRARIES: CorpusLibrary[] = ["corpus", ...LAWS.map(({ library }) => library)];

export type LawChoices = Record<LawLibrary, boolean>;

/** A saved choice survives a missing or unreadable file, but Canon must not try to read it. */
export function lawsInUse(lawOn: LawChoices, status: CorpusStatus | null) {
  return LAWS.filter(
    ({ library }) =>
      lawOn[library] &&
      status?.libraries?.some(
        (file) => file.library === library && file.exists && file.docCount > 0,
      ),
  );
}

export type Law = (typeof LAWS)[number];
