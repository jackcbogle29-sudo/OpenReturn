import { useEffect, useState } from "react";
import { FilingStore, type DesktopSettings } from "../core/filingStore";
import { READ_HERE } from "../core/readHere";
import type { CorpusStatus, DesktopKernel } from "../kernel/types";
import { LibraryManager } from "./LibraryManager";
import { ModelSettings } from "./ModelSettings";

export function SettingsView(props: {
  kernel: DesktopKernel;
  corpusStatus: CorpusStatus | null;
  settings: DesktopSettings;
  onSaveSettings: (next: DesktopSettings) => Promise<void>;
  onLibrariesChanged: () => Promise<void>;
  onKeysChanged: () => void;
}) {
  const { kernel, corpusStatus, settings, onSaveSettings, onLibrariesChanged, onKeysChanged } =
    props;
  const [draft, setDraft] = useState<DesktopSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  async function persistSettings(next: DesktopSettings) {
    setDraft(next);
    await onSaveSettings(next);
    setStatusMsg("Preferences saved to local app.db.");
  }

  async function exportBackup() {
    if (!kernel.db.exportBackup) return;
    if (await new FilingStore(kernel).hasEvalReturns())
      return setStatusMsg("An eval is running. Export the backup when it has ended.");
    const saved = await kernel.db.exportBackup("openreturn-backup.db");
    if (saved) setStatusMsg(`Exported SQLite backup to ${saved}`);
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="mx-auto max-w-[740px] space-y-6">
        {statusMsg && (
          <div
            className="rounded-xl border px-4 py-3 text-[14px]"
            style={{ background: "var(--positive-bg)", color: "var(--positive-fg)" }}
          >
            {statusMsg}
          </div>
        )}

        {/* Appearance */}
        <section className="rounded-xl border p-5" style={{ background: "var(--bg-panel)" }}>
          <h2
            className="text-[12.5px] font-semibold tracking-wider uppercase"
            style={{ color: "var(--text-tertiary)" }}
          >
            Appearance
          </h2>
          <div className="mt-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[15px] font-medium">Window Theme</div>
              <div className="text-[13.5px]" style={{ color: "var(--text-secondary)" }}>
                Follow your OS appearance or pin Light / Dark mode (OpenReturn violet palette).
              </div>
            </div>
            <div
              className="inline-flex rounded-lg border p-1 text-[13.5px]"
              style={{ background: "var(--bg-canvas)" }}
            >
              {(["light", "dark", "system"] as const).map((theme) => (
                <button
                  key={theme}
                  onClick={() => void persistSettings({ ...draft, theme: theme })}
                  className="rounded-md px-3.5 py-1.5 font-medium capitalize"
                  style={{
                    background: draft.theme === theme ? "var(--bg-active)" : "transparent",
                    color: draft.theme === theme ? "var(--accent-fg)" : "var(--text-secondary)",
                  }}
                >
                  {theme}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Models */}
        <section
          id="settings-models"
          className="space-y-4 rounded-xl border p-5"
          style={{ background: "var(--bg-panel)" }}
        >
          <h2
            className="text-[12.5px] font-semibold tracking-wider uppercase"
            style={{ color: "var(--text-tertiary)" }}
          >
            Models
          </h2>
          <ModelSettings
            kernel={kernel}
            settings={settings}
            onSaveSettings={onSaveSettings}
            onKeysChanged={onKeysChanged}
          />
        </section>

        {/* What the model gets to see */}
        <section
          id="settings-documents"
          className="rounded-xl border p-5"
          style={{ background: "var(--bg-panel)" }}
        >
          <h2
            className="text-[12.5px] font-semibold tracking-wider uppercase"
            style={{ color: "var(--text-tertiary)" }}
          >
            Your Documents
          </h2>
          <label className="mt-3.5 flex items-start gap-3">
            <input
              type="checkbox"
              checked={draft.readHere}
              onChange={(event) =>
                void persistSettings({ ...draft, readHere: event.target.checked })
              }
              className="mt-1 h-4 w-4 shrink-0"
            />
            <span className="text-[15px] font-medium">{READ_HERE}</span>
          </label>
          <div
            className="mt-1.5 space-y-2 pl-7 text-[13.5px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            <p>
              A file you give Cade in a return is read here. The model gets its text, never the
              file, and a stand-in such as [SSN-1] for each name, employer, address, ID or account
              number, birth date and contact detail that is found in the file or in what you type.
              Ask also hides details found in any of your own returns. Amounts are sent. A photo
              takes some seconds a page, and a poor one is refused.
            </p>
            <p>
              This can miss something: a name that nothing marks as one, a number with no label, a
              misread scan. The Documents page and Analyze a Return would send the file itself, so
              they read nothing while this is on.
            </p>
          </div>
        </section>

        {/* Local Data */}
        <section
          className="space-y-3.5 rounded-xl border p-5 text-[14px]"
          style={{ background: "var(--bg-panel)" }}
        >
          <div className="flex items-center justify-between">
            <h2
              className="text-[12.5px] font-semibold tracking-wider uppercase"
              style={{ color: "var(--text-tertiary)" }}
            >
              Your Data
            </h2>
            {kernel.db.exportBackup && (
              <button onClick={() => void exportBackup()} className="desktop-btn">
                Export app.db Backup…
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-y-2.5">
            <span style={{ color: "var(--text-secondary)" }}>Your data (app.db)</span>
            <span
              className="col-span-2 truncate font-mono text-[13px]"
              title={corpusStatus?.appDbPath}
            >
              {corpusStatus?.appDbPath ?? "—"}
            </span>
          </div>
        </section>

        {/* Libraries */}
        <section
          id="settings-libraries"
          className="space-y-3.5 rounded-xl border p-5"
          style={{ background: "var(--bg-panel)" }}
        >
          <h2
            className="text-[12.5px] font-semibold tracking-wider uppercase"
            style={{ color: "var(--text-tertiary)" }}
          >
            Reference Libraries
          </h2>
          <LibraryManager
            kernel={kernel}
            corpusStatus={corpusStatus}
            settings={settings}
            onSaveSettings={onSaveSettings}
            onLibrariesChanged={onLibrariesChanged}
          />
        </section>
      </div>
    </div>
  );
}
