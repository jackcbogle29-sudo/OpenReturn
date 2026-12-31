/* A third jurisdiction has law only. Its name, saved choice and publication are independent. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openLawSection } from "../../../src/canonHost/lawReader";
import { installedLawJurisdictions } from "../../../src/canonHost/libraryDb";
import { searchLibrary } from "../../../src/canonHost/librarySearch";
import { loadSettings, saveSettings } from "../../../src/core/desktopSettings";
import { lawLibraries } from "../../../src/core/lawLibraries";
import { keepCanonConnected } from "../../../src/core/state/canonLink";
import { StateCell } from "../../../src/core/state/readable";
import { verifiedSectionsFor, type StatuteCoverageData } from "../../../src/core/statuteCoverage";
import generatedCoverage from "../../../src/data/statute-coverage.json";
import type {
  CorpusLibrary,
  CorpusStatus,
  Jurisdiction,
  LibraryDocument,
  LibraryStatus,
} from "../../../src/kernel/types";
import { askScreen } from "../../../src/viewModels/askScreen";
import { libraryManager } from "../../../src/viewModels/libraryManager";
import { libraryScreen } from "../../../src/viewModels/libraryScreen";
import { createNavigation } from "../../../src/viewModels/navigation";
import { statusBar } from "../../../src/viewModels/statusBar";
import { openTestApp, type TestApp } from "../support/appModel";

vi.mock("../../../../canon/src/jurisdiction", async (original) => {
  const real = await original<typeof import("../../../../canon/src/jurisdiction")>();
  return {
    ...real,
    ALL_JURISDICTIONS: ["federal", "CA", "ZZ"],
    jurisdictionName: (id: Jurisdiction) =>
      String(id) === "ZZ" ? "Example" : real.jurisdictionName(id),
    lawSourcesOf: (ids: Jurisdiction[]) => (String(ids[0]) === "ZZ" ? [] : real.lawSourcesOf(ids)),
  };
});

const ZZ = "ZZ" as Jurisdiction;
const extra = "law:ZZ" as CorpusLibrary;
const libraries: CorpusLibrary[] = ["corpus", "law:federal", "law:CA", extra];
let model: TestApp["model"];
let files: LibraryStatus[];
let managed: boolean;

function file(library: CorpusLibrary, exists = true): LibraryStatus {
  return {
    library,
    path: "",
    exists,
    docCount: exists ? 1 : 0,
    blockCount: 4,
    sizeBytes: 1000,
    lastIngested: "2026-01-26T00:00:00Z",
    embeddingModel: null,
  };
}

beforeEach(async () => {
  ({ model } = await openTestApp());
  managed = false;
  files = libraries.map((name) => file(name));
  model.kernel.corpus.status = vi.fn(
    async () =>
      ({
        corpusExists: true,
        managed,
        libraries: [...files],
      }) as CorpusStatus,
  );
  model.kernel.corpus.query = vi.fn(async () => [{ found: 1 }]);
  model.kernel.corpus.listDocuments = vi.fn(async () => []);
});

async function open() {
  await model.appSettings.load();
  keepCanonConnected(model.kernel, model.appSettings, model.returnList);
  const nav = createNavigation();
  const screen = libraryScreen(model, nav);
  screen.state.subscribe(() => {});
  screen.actions.openTab("law");
  const manager = libraryManager(model, true);
  const bar = statusBar(model, nav);
  const ask = askScreen(model, new StateCell<string | null>(null));
  const row = (name: CorpusLibrary) =>
    manager.state.get().files.find(({ library }) => library === name);
  return { manager, screen, bar, ask, row, nav };
}

describe("one saved choice per law", () => {
  it("only offers a published file with both a complete hash and a URL", () => {
    const registry = [{ id: ZZ, name: "Example" }];
    const release = (sha256: string, url: string) =>
      lawLibraries(registry, {
        version: "v1",
        files: [{ jurisdiction: "ZZ", file: "law-zz.db", sizeBytes: 1, sha256, url }],
      })[0].release;
    const hash = "ab".repeat(32);
    expect(lawLibraries(registry, { version: "v1", files: [] })[0].release).toBeNull();
    expect(release(hash, "")).toBeNull();
    expect(release("g".repeat(64), "https://example.invalid")).toBeNull();
    expect(release(hash.slice(1), "https://example.invalid")).toBeNull();
    expect(release(hash, "https://example.invalid")).toEqual({ version: "v1", sizeBytes: 1 });
  });

  it("starts with the instructions' jurisdictions only and never saves a map as text", async () => {
    const db = model.kernel.db;
    const settings = await loadSettings(db);
    expect(settings.lawOn).toEqual({ "law:federal": true, "law:CA": true, "law:ZZ": false });
    await saveSettings(db, settings);
    const rows = await db.query("SELECT key, value FROM desktop_settings WHERE key LIKE 'law%'");
    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({ key: "law:ZZ", value: "false" });
  });

  it("reads and writes the old keys, and leaves a future state's row for an upgrade", async () => {
    const db = model.kernel.db;
    await db.execute(
      "INSERT INTO desktop_settings VALUES ('lawCaOn','false'), ('law:ZZ','true'), ('law:XY','true')",
    );
    const settings = await loadSettings(db);
    expect(settings.lawOn).toEqual({ "law:federal": true, "law:CA": false, "law:ZZ": true });
    await saveSettings(db, { ...settings, theme: "dark" });
    expect(await db.query("SELECT value FROM desktop_settings WHERE key='lawCaOn'")).toEqual([
      { value: "false" },
    ]);
    expect(await db.query("SELECT value FROM desktop_settings WHERE key='law:XY'")).toEqual([
      { value: "true" },
    ]);
    await db.execute("UPDATE desktop_settings SET value='light' WHERE key='theme'");
    expect((await loadSettings(db)).lawOn).toEqual(settings.lawOn);
    const { manager } = await open();
    manager.actions.switchOn("law:CA", true);
    manager.actions.switchOn("law:federal", false);
    await model.appSettings.save({ theme: "system" });
    expect((await loadSettings(db)).lawOn).toEqual({
      "law:federal": false,
      "law:CA": true,
      "law:ZZ": true,
    });
    expect(await db.query("SELECT value FROM desktop_settings WHERE key='lawCaOn'")).toEqual([
      { value: "true" },
    ]);
  });
});

describe("the library, status bar, Ask and Canon see the same laws", () => {
  it("distinguishes an unpublished law, a missing release and a broken file", async () => {
    files = [
      file("corpus"),
      { ...file("law:federal"), docCount: 0 },
      file("law:CA", false),
      file(extra, false),
    ];
    const { manager, row, screen } = await open();
    expect(model.kernel.corpus.status).toHaveBeenCalledWith(libraries);
    expect(manager.state.get().files.map(({ library }) => library)).toEqual(libraries.slice(1));
    expect(row(extra)).toMatchObject({
      shortName: "Example law",
      version: "Not published yet.",
      on: false,
      canInstall: false,
      command: null,
    });
    expect(row("law:CA")).toMatchObject({
      version: "Not on this computer.",
      on: false,
      canInstall: false,
      command: "npm run corpus -- law fetch --jurisdiction CA",
    });
    expect(row("law:federal")?.version).toMatch(/can.t be read/);
    expect(row("law:federal")?.command).toBe(
      "npm run corpus -- law fetch --jurisdiction federal --force",
    );
    expect(screen.state.get().filters).toEqual([]);
    expect(model.kernel.corpus.listDocuments).not.toHaveBeenCalledWith("law:federal");
    managed = true;
    await model.appSettings.load();
    expect(row("law:CA")).toMatchObject({ canInstall: true, command: null });
    expect(row("law:federal")).toMatchObject({ canInstall: true, command: null });
    expect(row(extra)).toMatchObject({ canInstall: false, command: null });
  });

  it("includes a local build only on request and never opens an excluded file", async () => {
    const { row, manager, screen, bar, ask, nav } = await open();
    expect(row(extra)).toMatchObject({ version: "Built here on 2026-01-26", on: false });
    const settings = libraryManager(model);
    expect(settings.state.get().files.slice(1)).toEqual(manager.state.get().files);
    expect(screen.state.get().filters).not.toContainEqual([ZZ, "Example"]);
    expect(bar.state.get().laws.map(({ name }) => name)).not.toContain("Example law");
    expect(ask.state.get().switches.map(({ id }) => id)).toEqual(["federal", "CA"]);
    expect(await installedLawJurisdictions()).toEqual(["federal", "CA"]);
    await expect(
      searchLibrary({ library: extra, query: "words", limit: 1, mode: "fts" }),
    ).rejects.toThrow();
    expect(vi.mocked(model.kernel.corpus.query).mock.calls.map(([lib]) => lib)).not.toContain(
      extra,
    );
    manager.actions.switchOn(extra, true);
    expect(screen.state.get().filters).toContainEqual([ZZ, "Example"]);
    expect(settings.state.get().files.find((file) => file.library === extra)?.on).toBe(true);
    expect(bar.state.get().laws.map(({ name }) => name)).toContain("Example law");
    expect(ask.state.get().switches).toContainEqual({ id: ZZ, label: "Example law", on: true });
    expect(await installedLawJurisdictions()).toEqual(["federal", "CA", "ZZ"]);
    screen.actions.filterBy(ZZ);
    expect(model.kernel.corpus.listDocuments).toHaveBeenCalledWith(extra);
    screen.actions.write("3.002");
    screen.actions.search();
    expect(nav.law.get().place).toBeNull();
    expect(screen.state.get().searching).toBe(true);
    screen.actions.openTab("forms");
    expect(screen.state.get().filter).toBe("all");
    screen.actions.openTab("law");
    screen.actions.filterBy(ZZ);
    manager.actions.switchOn(extra, false);
    expect(screen.state.get().filter).toBe("federal");
    expect(bar.state.get().laws.map(({ name }) => name)).not.toContain("Example law");
    expect(ask.state.get().switches.map(({ id }) => id)).toEqual(["federal", "CA"]);
    expect(verifiedSectionsFor(generatedCoverage as StatuteCoverageData, ZZ)).toEqual([]);
  });

  it("keeps the instruction switches, uses all shown when none is on, and declines law alone", async () => {
    const { manager, ask } = await open();
    const send = vi.spyOn(model.questions, "ask").mockReturnValue(null);
    const submit = () => {
      model.connection.update((before) => ({ ...before, canonReady: true }));
      ask.actions.write("Which rules apply?");
      ask.actions.ask();
    };
    manager.actions.switchOn("law:CA", false);
    submit();
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ jurisdictions: ["federal", "CA"] }),
    );
    manager.actions.switchOn(extra, true);
    submit();
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ jurisdictions: ["federal", "CA", "ZZ"] }),
    );
    ask.actions.searchIn("federal", false);
    ask.actions.searchIn("CA", false);
    submit();
    expect(send).toHaveBeenCalledTimes(2);
    expect(ask.state.get().scopeProblem).toMatch(/Example.*no instructions.*Federal or California/);
    ask.actions.searchIn(ZZ, false);
    submit();
    expect(send).toHaveBeenCalledTimes(3);
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ jurisdictions: ["federal", "CA", "ZZ"] }),
    );
    manager.actions.switchOn(extra, false);
    submit();
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({ jurisdictions: ["federal", "CA"] }),
    );
  });

  it("names the law needed by an old quote without reading a file that is off or gone", async () => {
    const { manager, nav, screen } = await open();
    manager.actions.switchOn("law:CA", false);
    nav.openLaw("ask", "ca-rtc-2025::sec::s17041::a");
    await vi.waitFor(() =>
      expect(screen.state.get().law?.problem).toMatch(/Include California law/),
    );
    expect(screen.state.get().law?.backLabel).toBe("Back to the question");
    for (const citation of ["CA 17041(a)", "ca-rtc-2025::sec::s17041::a"]) {
      await expect(openLawSection(citation)).rejects.toThrow(/Include California law/);
    }
    expect(vi.mocked(model.kernel.corpus.query).mock.calls.map(([lib]) => lib)).not.toContain(
      "law:CA",
    );
    files = [file("law:CA", false)];
    await model.appSettings.load();
    await model.appSettings.switchLaw("law:CA", true);
    await expect(openLawSection("CA 17041(a)")).rejects.toThrow(/Include California law/);
    expect(vi.mocked(model.kernel.corpus.query).mock.calls.map(([lib]) => lib)).not.toContain(
      "law:CA",
    );
  });
});

describe("adding and removing a file on the law tab", () => {
  it("leaves the choice alone on cancel or failure and shows only the new error", async () => {
    managed = true;
    files = [file("law:CA", false)];
    const { manager } = await open();
    manager.actions.switchOn("law:CA", false);
    model.kernel.corpus.installLibrary = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error("file in use"));
    await model.appSettings.installLibrary("law:CA");
    expect(model.appSettings.settings.get().lawOn["law:CA"]).toBe(false);
    expect(manager.state.get().problem).toBeNull();
    await model.appSettings.installLibrary("law:CA");
    expect(manager.state.get().problem).toBe("file in use");
    expect(libraryManager(model, true).state.get().problem).toBeNull();
    expect(model.appSettings.settings.get().lawOn["law:CA"]).toBe(false);
  });

  it("refreshes an open tab on addition, replacement and removal, remembering the saved choice", async () => {
    managed = true;
    files = [file("law:federal", false)];
    let title = "First";
    model.kernel.corpus.listDocuments = vi.fn(async () => [{ title } as LibraryDocument]);
    const { manager, screen, row } = await open();
    manager.actions.switchOn("law:federal", false);
    model.kernel.corpus.installLibrary = async () => {
      files = [file("law:federal")];
      return true;
    };
    manager.actions.install("law:federal");
    await vi.waitFor(() => expect(screen.state.get().books[0]?.title).toBe("First"));
    expect(row("law:federal")?.on).toBe(true);
    expect((await loadSettings(model.kernel.db)).lawOn["law:federal"]).toBe(true);
    title = "Replacement";
    manager.actions.install("law:federal");
    await vi.waitFor(() => expect(screen.state.get().books[0]?.title).toBe("Replacement"));
    model.kernel.corpus.removeLibrary = async () => {
      files = [file("law:federal", false)];
    };
    manager.actions.remove("law:federal");
    await vi.waitFor(() => expect(screen.state.get().books).toEqual([]));
    expect(model.appSettings.settings.get().lawOn["law:federal"]).toBe(true);
    expect(row("law:federal")?.on).toBe(false);
  });
});
