/*
 * The list of library files with what each holds, and the actions on each:
 * switch a law library on or off, install a file, remove a file. The law tab,
 * status bar and Settings all show it.
 */
import { useId, useState } from "react";
import type { AppModel } from "../core/state/appModel";
import type { CorpusLibrary } from "../kernel/types";
import { libraryManager, type LibraryFile } from "../viewModels/libraryManager";
import { useViewModel } from "./useViewModel";

function sizeLabel(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return megabytes >= 1000 ? `${(megabytes / 1024).toFixed(2)} GB` : `${megabytes.toFixed(0)} MB`;
}

/* Install, replace or remove one library file. A removal is confirmed first. */
function LibraryFileActions(props: {
  library: LibraryFile;
  confirming: boolean;
  onConfirming: (confirming: boolean) => void;
  onInstall: () => void;
  onRemove: () => void;
}) {
  const { library: lib, confirming } = props;
  return (
    <div className="mt-2.5 flex items-center gap-2">
      <button onClick={props.onInstall} className="desktop-btn h-8 px-3 text-[12.5px]">
        {lib.available ? "Replace from a file…" : "Add from a file…"}
      </button>
      {lib.available && lib.optional && !confirming && (
        <button
          onClick={() => props.onConfirming(true)}
          className="desktop-btn h-8 px-3 text-[12.5px]"
        >
          Remove
        </button>
      )}
      {confirming && (
        <>
          <button
            onClick={props.onRemove}
            className="desktop-btn h-8 px-3 text-[12.5px]"
            style={{ color: "var(--danger-fg)", borderColor: "var(--danger-fg)" }}
          >
            Delete the file
          </button>
          <button
            onClick={() => props.onConfirming(false)}
            className="desktop-btn h-8 px-3 text-[12.5px]"
          >
            Keep it
          </button>
        </>
      )}
    </div>
  );
}

function LibraryCard(props: {
  library: LibraryFile;
  confirming: boolean;
  onSwitch: (on: boolean) => void;
  onConfirming: (confirming: boolean) => void;
  onInstall: () => void;
  onRemove: () => void;
}) {
  const { library: lib } = props;
  const reason = useId();
  return (
    <div className="rounded-lg border p-3" style={{ background: "var(--bg-canvas)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                background: lib.exists && lib.on ? "var(--positive-fg)" : "var(--border-strong)",
              }}
            />
            {lib.shortName}
          </div>
          {lib.longName && (
            <div className="mt-0.5 text-[12.5px]" style={{ color: "var(--text-secondary)" }}>
              {lib.longName}
            </div>
          )}
        </div>
        {lib.optional && (
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[12.5px]">
            <input
              type="checkbox"
              aria-label={`Include ${lib.shortName}`}
              disabled={!lib.available}
              aria-describedby={lib.available ? undefined : reason}
              checked={lib.on}
              onChange={(event) => props.onSwitch(event.target.checked)}
            />
            Include
          </label>
        )}
      </div>

      <div id={reason} className="mt-2 text-[12.5px]" style={{ color: "var(--text-secondary)" }}>
        {lib.available ? (
          <>
            <span className="font-medium" style={{ color: "var(--text-primary)" }}>
              {lib.version}
            </span>
            {" · "}
            {lib.docCount.toLocaleString()} {lib.docCount === 1 ? "document" : "documents"} ·{" "}
            {lib.blockCount.toLocaleString()} {lib.blockCount === 1 ? "passage" : "passages"} ·{" "}
            {sizeLabel(lib.sizeBytes)}
          </>
        ) : (
          <>
            {lib.version}
            {lib.command && (
              <>
                {" "}
                Run <code>{lib.command}</code>, then open the app again.
              </>
            )}
          </>
        )}
      </div>

      {lib.canInstall && (
        <LibraryFileActions
          library={lib}
          confirming={props.confirming}
          onConfirming={props.onConfirming}
          onInstall={props.onInstall}
          onRemove={props.onRemove}
        />
      )}
    </div>
  );
}

export function LibraryManager({ model, lawsOnly }: { model: AppModel; lawsOnly?: boolean }) {
  const [{ files, managed, problem }, actions] = useViewModel(() =>
    libraryManager(model, lawsOnly),
  );
  const [confirmRemove, setConfirmRemove] = useState<CorpusLibrary | null>(null);

  if (files.length === 0) {
    return (
      <div className="text-[13.5px]" style={{ color: "var(--text-secondary)" }}>
        No library files in this preview.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {lawsOnly && problem && (
        <p role="alert" className="text-[13.5px]" style={{ color: "var(--danger-fg)" }}>
          {problem}
        </p>
      )}
      {files.map((file) => (
        <LibraryCard
          key={file.library}
          library={file}
          confirming={confirmRemove === file.library}
          onSwitch={(on) => actions.switchOn(file.library, on)}
          onConfirming={(confirming) => setConfirmRemove(confirming ? file.library : null)}
          onInstall={() => actions.install(file.library)}
          onRemove={() => {
            setConfirmRemove(null);
            actions.remove(file.library);
          }}
        />
      ))}

      {!managed && !lawsOnly && (
        <div className="text-[12.5px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
          This development run reads the repository&apos;s library files, so it cannot add or remove
          them. Use <span className="font-mono">npm run corpus</span> for that. A law library can
          still be switched off here.
        </div>
      )}
    </div>
  );
}
