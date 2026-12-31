# Job 43: A person picks which states' law is in the Reference Library

**Stand:** ready to build, waits for nothing. New branch `codex-job-43` from the maintainer's `main` 454d830da, base `codex-base-43`. Marker line `Queue job: 43`. It can be built at the same time as job 42, and goes to the maintainer before it.

## Goal
The app knows two law files by name, federal and California, in about fifteen places. After this job the list comes from Canon's registry, and a person switches each state's law on or off on the Reference Library's own law tab. A new state is then a row in the registry and an entry in the release list. It needs no new setting and no edit in the desktop app. Texas (job 42) is the first one.

The maintainer's words on issue #1227: "when a user selects/includes Texas as a reference there, they've added the Texas library", and "dynamic per-state entries (`law:<ST>` + a map/list in settings driven by the registry/manifest) rather than adding a hardcoded `lawTxOn` boolean". Both are right. His three spots are real, but they are not all: see Structure.

## Success
- [ ] The law tab lists each law of the registry with a checkbox. Settings and the status bar show the same choice, from the same view model.
- [ ] A made-up state `ZZ` works in the tests with no code of its own. After job 42 the desktop compiles and shows Texas with no edit.
- [ ] Nobody's saved choice changes, up or down. People who never touch the list see what they see today.
- [ ] The app downloads nothing, as today, so all of this works offline.

What each row says ("here" means that the file exists and holds a document):

| The law file | Checkbox | Words and action |
| --- | --- | --- |
| Here | works | the version, as in Settings today |
| Here, built locally, release not published | works | "Built here on (date)" |
| Not here, published, development run | off, disabled | "Not on this computer", `npm run corpus -- law fetch --jurisdiction CA`, then open the app again |
| Not here, published, the app owns the files | off, disabled | the "Add from a file…" that Settings has |
| Not here, not published | off, disabled | "Not published yet." No button, no command, no address |
| Exists but empty or broken | as not here | says that the file can't be read |

What the choice does (expected values worked out by hand):

| Case | Expected |
| --- | --- |
| Nothing saved | federal and California on, every other state off |
| `lawCaOn` = `false` from today's build | California off in the new build, and still `false` for an older build that opens the same data |
| `law:ZZ` = `true`, then an older build saves its theme | the row is still there, and `ZZ` is on again after the update |
| `law:ZZ` saved, but the registry has no `ZZ` | ignored, not deleted, no crash |
| `ZZ` on and here | a button on the law tab, a dot in the status bar, a switch in Ask that starts on |
| `ZZ` off or not here | none of the three. Its file is never read, by search, Ask or a review |
| `ZZ` switched off while its tab is open | the tab goes to federal |
| Ask, all shown switches on, `ZZ` not included | sends `["federal","CA"]`, and the answer's header reads "federal + CA" as today |
| Ask, `ZZ` included, all on | `["federal","CA","ZZ"]` |
| Ask, no switch on | every shown one, as today |
| Ask, only `ZZ` on | the question is not sent. One line says why (see Traps) |
| An old answer quotes a law that is now off or missing | the reader names that law and says to include it. Not "has no section", not a file path |
| "Add from a file…" is cancelled or fails | the choice stays as it was. A failure says why on the screen where the person pressed |
| "Add from a file…" succeeds | that law is on, also when it was off: adding is including |
| Its file is removed | not searched and not shown. The saved choice stays |

## Structure
1. **One list, in the Model.** A small file in `desktop/src/core/` makes the list from `ALL_JURISDICTIONS` (`canon/src/jurisdiction.ts:50`) and `lawLibrary` (`canon/src/db/libraryNames.ts:13`). The registry says which laws there can be. `canon/seed/law.manifest.json` only says which are published: a 64 digit hex `sha256` and a `url`, the test in `canon/scripts/corpus/lawFetch.ts:59`. No manifest entry means not published.
2. **One small table: who has instructions.** `{ federal: "IRS", CA: "FTB" }`, the jurisdictions whose instructions are in `corpus.db`. It answers four questions: what is on before anybody chooses, which switches always show, the publisher in Ask's labels, and the filter of the forms tab. It is not a list of states: a state with law only is not in it. Job 42 plans to put this fact in the registry. Whoever comes second joins the two, so that it stands in one place.
3. **The kernel gets names, not a list.** `corpus_status` takes the library names from the page. In `desktop/src-tauri/src/corpus.rs` one pure function turns a name into a path: `corpus`, or `law:` with `federal` or two capital letters, gives `<lower case>.db`, as `lawFileName` does. Anything else is an error. It replaces `known_library` (357), `resolve_library_path` (410) and the four per-state fields (22 to 25), also in `kernel/types.ts:43-55`, `nodeKernel.ts` and `tauriKernel.ts`. `CorpusLibrary` and `Jurisdiction` become Canon's own types.
4. **Settings hold a map** from library to on or off (`desktop/src/core/desktopSettings.ts`), one row each: `law:ZZ`. Federal and California keep the row names they have, `lawFederalOn` and `lawCaOn`, through a table of those two old names. So there is no migration, no second copy that can disagree, and an older build sees the last choice.
5. **Every reader asks the list:** `core/state/canonLink.ts:17`, `viewModels/libraryInfo.ts`, `libraryManager.ts`, `statusBar.ts:52`, `libraryScreen.ts:98-129` and `:192`, `ui/library/SearchForm.tsx`, `askScreen.ts:44`, `ui/ask/QuestionForm.tsx:53`, `core/statuteCoverage.ts:142-161`. Names come from `jurisdictionName`. Titles stay in one table by law source, the one in `ui/LawReader.tsx:23` moved to a view model file. A source with no title reads "Texas law". Don't write "tax law": the first Texas file holds the state's constitution and its Family Code.
6. **The law tab** reuses `libraryManager` and `ui/LibraryManager.tsx`, limited to the law files, under its own heading. No second component.
7. **No state's citation is spelled in the desktop.** The reader writes `CA ${number}` twice (`canonHost/lawReader.ts:37`, `ui/LawReader.tsx:75`). Use Canon's `citationIn` and the `citation` of each entry in the contents: Canon reads back what it prints. For a bare number typed on a state's tab, put the code in front (`ZZ 12`). If Canon can't read that, it is a text search of that state.

**Accessibility.** Each checkbox has the law in its name ("Include California law"). Today all are called "Search it". The reason that a row is disabled is tied to its checkbox. The coloured dot is never the only sign, in the status bar either.

## Traps
- **An unknown law name opens the IRS library today.** `resolve_library_path` falls back to `corpus.db`, and the list, sections, blocks and source commands (475 to 523) never check the name. A Texas tab built on that shows 516 IRS and FTB documents as Texas law. The error must come from the name rule, in every command.
- `saveSettings` writes `String(value)` for each setting: a map becomes `[object Object]`. `AppSettings.save` merges one level, so a change must carry the whole map.
- **Default off is the point.** `law fetch` with no state installs every file. With a new state on by default, Texas passages would take places in everybody's statute round, which has one budget for all statutes.
- `jurisdictionOfPublisher` throws for a publisher it does not know. Filter the forms tab with the small table, or a newer `corpus.db` breaks the screen.
- The tabs share one filter. With Texas picked on the law tab, the forms tab must fall back to all, not to an empty list.
- `verifiedSectionsFor` gives the federal sections for anything but `CA`: a Texas tab would call three federal sections its own.
- On a state's tab "3.002" must not open the federal regulation 3.002.
- **The list and the way to add a file are now on the same screen as the books.** A law whose books failed to load stays failed when its file arrives, because what is read is read again only for a first watcher (`core/state/loaded.ts:16`). Read the open law again when its file comes or goes.
- `installLibrary` answers `false` when the person cancels, and `AppSettings.installLibrary` ignores the answer. Only `true` switches the law on.
- A failure is shown in Settings and in the status bar panel only. The law tab must show it too, and no old one (`settingsScreen.ts` has the pattern).
- **Ask reads the law only after a judge has read instruction passages** (`canon/src/workflows/ask/index.ts:208`). A state with law and no instructions, asked alone, always ends in "not covered", and its file is never opened. So don't send that question. Say, for example, "Texas has law here but no instructions. Keep Federal or California on too."
- A half copied file is never read: the copy goes to `.db.partial` and is renamed. Keep that. On Windows the rename fails while the file is open: show the error, and the old file stays.

## Confirmed
Run at 454d830da, in scratch copies, with a small stand-in library:
- With a Texas row and a Texas law source in Canon and Cade, the desktop has exactly three new type errors today: `canonHost/libraryDb.ts:25`, `ui/LawReader.tsx:23`, `viewModels/lawPage.ts:89`. With a rough version of steps 1 to 5 and 7 (without the search form and Ask) it had none, and Texas was in the list with no desktop edit, off and unpublished.
- Settings: today's build reads rows it does not know with no crash and leaves them alone when it saves. The rough version kept each saved choice of the second table's first four rows.
- The name rule, in a small Rust program: 15 names, `law:TX` gives `tx.db`, `law:../x` and `law:ca` are errors. Today's rule gave `corpus.db` for every name but two.
- Ask with `["TX"]`: "not covered" after two steps, only `corpus.db` read. With Texas in the list but switched off, its file was not searched.
- With California off, `CA 17041(a)` answers "The law library has no section CA 17041(a)."
- `citationIn` and `parseLawTarget` agree for eight sections of the three sources.

Read, not run: the kernel's commands, the screens, install and remove. The app has no download of its own: "Add from a file…" opens a file dialog.

**Not checked:** the real window, Windows, `cargo test`, Vitest, lint, a mock of the registry in Vitest. The page in a checkout never owns the library files, so "Add" and "Remove" can only be tested without a window.

## Owns
`desktop/src-tauri/src/corpus.rs`, the desktop files named above, their tests, `desktop/tests/e2e/specs/library.e2e.ts` (it reads the two fields that go away), and the Reference Library and Ask rows of `desktop/README.md`. Nothing in `canon/`, `cade/` or `engine/`.

## Overlaps
- **Job 42** adds the Texas rows in Canon and in Cade's copy, the law source, and the unpublished manifest entry. This job only reads them.
- **Order:** 43 first, then 42 needs no desktop file. If 42 comes first, it had to touch `kernel/types.ts`, `ui/LawReader.tsx` and `core/statuteCoverage.ts` to compile. Keep this job's version of all three, and move its Texas title to the new table of titles. Step 7 stands in both files: the second one takes what is there.
- **What this job expects of 42,** and finds in its file: an entry with empty `sha256` and `url`, Canon reads back each citation that it prints, `TX 3.102` is read as the Family Code, and a question sent with `["federal","CA"]` keeps today's prompt.
- The layout of "(a-1)" in `core/lawLines.ts` belongs to neither job. It is a small pull request after both: it changes how all law text is laid out, and only real Texas text can check it. Today no word is lost. The number is not bold, and a "(1)" under it is not indented when "(a-1)" is a block of its own (run).
- Jobs 44 to 49: no shared file known.

## Leave out
- Name these two in the pull request: an Ask that answers from a state's law alone (that is Canon's), and a check that a file added for one state holds that state's law (today any library file is taken in any place).
- Downloading a law file inside the app, state instructions on the forms tab, words about the California return, the conformity note, the form graph, "(a-1)".

**One pull request.** If it does not fit, cut here: first steps 1 to 5 and 7 with nothing new on the screen, then the list on the law tab and the switches in Ask.

## Check
**Fail first:** (1) `law:ZZ` in the Rust name rule, and a list command with an unknown name. (2) A saved `lawCaOn` and a `law:ZZ` row through load, save and load. (3) The view models with `ZZ` unpublished, here, on and off, and each row of the second table. (4) The reader's words for a law that is off. (5) Add: cancelled, failed, done, with that law's tab open. Give the pure functions the registry and the releases as arguments, so a test can pass `ZZ`. One Rust test reads the real manifest and asks a path for each entry, so job 42's row is tested the day it arrives.

**Run:** `npm --prefix desktop run typecheck`, `npm --prefix desktop test`, `npm --prefix desktop run build`, `cargo test --manifest-path desktop/src-tauri/Cargo.toml`, `npm --prefix desktop run e2e`, `npm run lint`, `npm run format:check`. No tax result changes. Then add job 42's rows (or scratch rows for `ZZ` in both registries and the manifest) on a throwaway copy, run the typecheck and the desktop tests again, and say so.

**In the running app**, on made-up data. `npm run sandbox` empties its data at each start, so for the first two steps open the debug build with one `OPENRETURN_DESKTOP_DATA_DIR` of its own.
1. `main`: switch California off in Settings and close. This branch: it is off on the law tab, in Settings and in the status bar.
2. Switch it on from the law tab, close, open: on in all three. Open `main` on the same folder: it opens, and California is on.
3. A copy with the third state: "not published yet", nothing to press. Then with a small law file for it: include it, see its button and its switch in Ask, and switch it off. Use a separate clone with its own `canon/.data`. A worktree reads the main checkout's library, and a made-up file would land in it.
4. The list with the keyboard alone.

On Windows, `npm run lint` sets its option the Unix way and the sandbox starts `node_modules/.bin/vite` itself. If one fails, run ESLint, or Vite and the debug build, by hand. Pictures for the pull request: the law tab with the three kinds of rows, the same in dark, the status bar panel, and Ask with a third switch.
