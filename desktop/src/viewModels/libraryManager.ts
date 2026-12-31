/* All three screens include, install or remove the same library files. */
import type { AppModel } from "../core/state/appModel";
import { derived } from "../core/state/readable";
import type { CorpusLibrary } from "../kernel/types";
import { librariesOf, type LibraryFile } from "./libraryInfo";
import type { ViewModel } from "./viewModel";

export type { LibraryFile };

export interface LibraryManagerState {
  files: LibraryFile[];
  /** This app can add and remove the files. */
  managed: boolean;
  problem: string | null;
}

export interface LibraryManagerActions {
  switchOn(library: CorpusLibrary, on: boolean): void;
  install(library: CorpusLibrary): void;
  remove(library: CorpusLibrary): void;
}

export function libraryManager(
  { appSettings }: AppModel,
  lawsOnly = false,
): ViewModel<LibraryManagerState, LibraryManagerActions> {
  const old = appSettings.work.get().notice;
  return {
    state: derived(
      [appSettings.libraries, appSettings.laws, appSettings.work],
      (status, laws, { notice }) => ({
        files: librariesOf(status, laws).filter((file) => !lawsOnly || file.optional),
        managed: status?.managed === true,
        problem: notice?.failed && notice !== old ? notice.text : null,
      }),
    ),
    actions: {
      switchOn: (library, on) => void appSettings.switchLaw(library, on),
      install: (library) => void appSettings.installLibrary(library),
      remove: (library) => void appSettings.removeLibrary(library),
    },
  };
}
