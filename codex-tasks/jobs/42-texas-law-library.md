# Job 42: the law library can hold the Texas law we rely on

**Where it stands:** new. **Branch:** `codex-job-42`. **Base:** `codex-base-42`, the maintainer's current `main` (written against `454d830da`). **Marker line:** `Queue job: 42`. **Waits for:** nothing. **Needs:** a computer that reaches `tcss.legis.texas.gov`. Test that before you take the job. If it can't, leave the job free and take the next one.

**One pull request, not two.** The sidecar, the Texas row and the manifest entry can't be split: tests on `main` fail when one is there without the others. A parser alone would be code that nothing uses.

## Goal

Whose income it is on a Texan couple's separate returns is state law, and today only an IRS publication stands behind our rule. After this job the library can hold the Texas text itself: Article XVI, section 15 of the constitution, and chapters 2, 3 and 4 of the Family Code. A person or an agent reads and cites it by section and subsection, as with California's code.

The maintainer gave the go-ahead in issue #1227. Git gets code only. After the merge **he** runs `npm run corpus -- law sync`, publishes `law-tx.db` and fills in the manifest. Until then nothing changes for anyone else.

## Success

1. With the four pages in place, `law sync --doc tx-law-2025` builds `tx.db`. Each of these reads finds its words (quotes from `docs/texas.md` in pull request #1234, which its author took from the pages):

| `law read` | Must print |
|---|---|
| `Tex. Const. art. XVI, § 15` | "shall be the separate property of that spouse" |
| `Tex. Fam. Code § 2.401` | "represented to others that they were married" |
| `Tex. Fam. Code § 3.002` | "other than separate property" |
| `Tex. Fam. Code § 3.005` | "all the income and property" |
| `Tex. Fam. Code § 3.102` | "revenue from separate property" |
| `Tex. Fam. Code § 4.104` | "in writing and signed by both parties" |

2. **Nothing is lost.** On the real pages, each word is in a block, a heading, or a counted note. The pull request gives the counts: sections by chapter, blocks, notes, unplaced numbers (aim for 0).
3. **Nobody else notices.** This table is a set of tests:

| Case | Expected | With only a bare Texas row added |
|---|---|---|
| Ask with federal and California on | The judges' prompt as today, no publisher filter | Every prompt gains "Libraries searched: federal and California only." (run) |
| Review of filing status, itemizing, Schedule A or a named deduction | `["federal", "CA"]`, as today | Gains `TX` (run) |
| Review of a key that no rule knows | `["federal", "CA", "TX"]`. With no `tx.db` the searches are the same, and the log names `TX` in `missing` | The same (run) |
| `law fetch`, before he publishes | Installs federal and California, says in one line that Texas is not published, exit code 0 | Handles both, then ends in an error (run) |
| `law fetch --jurisdiction TX`, before he publishes | The "not published yet" error | The same (read) |
| `law sync`, after a page changed | Stops before it touches `tx.db`. Names the page, both hashes in full, and what to do. The other documents still build | Stops, with 12 characters of each hash (read) |
| `3.001` | Still a Treasury regulation | The same (run) |
| `Tex. Tax Code § 171.0002` | Refused, never another code's section | Refused (run: no Texas citation is read today) |

4. **Git holds no page.** `.gitignore` covers `law/**/*.xml` and not `.htm`, and `law sync` writes the four pages next to the sidecar. Add the pattern in this job. Fixtures are a few short sections, cut by hand and marked as cut, about the size of `fixtures/caml/`.

## Structure

**First, look.** Download each page twice, some minutes apart, with the header the code sends (`PART_FETCH_HEADERS` in `lawSource.ts`). The hash must be the same both times. Compare with these from December 26, which another agent measured. Nobody has measured Article XVI.

| Page | sha256 on December 26 |
|---|---|
| `resources/FA/htm/FA.2.htm` | `5d0925a4c1a3128b5e6aea2e3509e62f2394ed85c1dcf1fcbbdcaaf380224f18` |
| `resources/FA/htm/FA.3.htm` | `ed76712a7e9e25b7317ff745fce71af4bc9fe9923129c2d6e0c1a686539056d3` |
| `resources/FA/htm/FA.4.htm` | `5553aa0c4a702b13b19737a3ae0421c1d19231f8b9916f2f3311cdc2a21853c6` |
| `resources/CN/htm/CN.16.htm` | not measured |

**One document, four pages, one source.** The regulations are already one document in several pinned files (`cfr-26/law.meta.json`, `ensureLawParts`). Texas is the same shape. Two documents would be worse: each law source is searched on its own and the hits take turns, so one constitutional section would take every second place. These names are fixed, because job 43 and later citations use them:

| What | Value |
|---|---|
| Sidecar | `sources/2025/law/state/tx/statutes/law.meta.json`, `docId` `tx-law-2025` |
| Law source, id prefix, file | `texas`, `tx-law-`, `law:TX` in `tx.db` |
| Section ids | `tx-law-2025::sec::fam-3.102`, `tx-law-2025::sec::const-16.15` |
| Printed citations | `Tex. Fam. Code § 3.102(a)`, `Tex. Const. art. XVI, § 15` |
| Also read | `TX 3.102` (Family Code), "Texas Family Code section 3.102", the article as `16` or `XVI` |
| Manifest entry | `{"jurisdiction": "TX", "file": "law-tx.db", "sha256": "", "sizeBytes": 0, "url": ""}`. `version` stays `law-v3` |

**`releasePoint` is the day you downloaded and hashed all four pages.** I know of no dated copy or dated address, so look for one, also behind the site's download page. The title says "as of" that date, as California's does. It is not a claim about 2025. Fill in `published` only if the pages print a date of their own.

**Reuse:** the outline step (`ecfrUnits.ts`) with a Texas numbering scheme next to `CA_SCHEME`, the blocks (`unitBlocks.ts`), the parts code, and scope as data like `caScope.ts`. From Article XVI only section 15 goes in, and the article's heading says so. If the page lacks it, the parser throws.

**A jurisdiction can have law and no instructions.** That is the one new idea. `publisherFilter` and `searchedLine` (`jurisdiction.ts:108-119`) ask "is every jurisdiction on?". They mean "every one that has documents in `corpus.db`". Let the table say it, and both ask that.

**Cade's copy** (`cade/src/canon/jurisdictions.ts`) gets the row too: a test compares the two lists. In `reviewDecision/jurisdictions.ts` the rows that say "federal and California forms read it" name those two. Only the last fallback stays "every jurisdiction". Texas joins the filing status review when Cade accepts a Texan.

**Printed citations parse back.** Today they do for all three sources (run), so the desktop needs no `CA ${number}` or `TX ${number}` trick: `lawReader.ts:37` and `LawReader.tsx:75` can use the citation itself.

## Traps

- **A missed list calls Texas law the Internal Revenue Code.** `FORMATS` in `corpusStore.ts:152` is an array, so the type check is silent. An unknown format becomes `pdf`, and `sourceOfFormat("pdf")` is `statute` (run). `SOURCES` in `lawInspect.ts:29` is a second such list.
- **Inserted subsections, `(a-1)`.** Texas law uses them often. Under `CA_SCHEME`, "(a-1)" is swallowed by (a)(2), and the unplaced count stays 0 (run). A scheme that knows it gives the id `a-1`, which (a)(1) has already, and the parse stops on the duplicate (run). The id needs another spelling. The citation stays `(a-1)`.
- **The number must say which body it is from.** `readLaw`, the section page and the contents rebuild the citation from the first word of the heading (`headingParts` in `lawRead.ts`). "15" alone is not enough.
- **History lines are not law.** "Added by Acts…", "Amended by…" and the constitution's bracketed dates follow a section's last paragraph. They must not end up in its last block. Keep the newest one in the section's heading, as California's rows do, because it is the only place where a reader sees since when the text holds.
- **Two texts of one section.** Texas prints both when two acts amended it, or when a new text starts later, each with a note above. If the four pages have one, use California's `-v2` rows, with the note in the heading. If not, a repeated number throws. `openRow` would otherwise add `-dup2` in silence.
- **The page shows today's law, not the law of 2025.** For each section in the first table, and 3.001, 3.007, 4.102 and 4.103, put the newest history date in the pull request. Name every section of the four pages that changed after January 1, 2025, and from when.
- **The hash stops a changed page. It can't bring the old one back.** From the merge to his sync, the pinned text is in no public place. Say so in the pull request in one line, with the date of the hashes, and ask him to sync soon. After his sync, `tx.db` holds the pages and later changes don't matter (`ensureLawParts`).
- **Bytes and encoding.** Hash the bytes as sent, not a file that an editor or a browser saved. `ingestLaw` decodes as UTF-8: check what the pages declare, and look at curly quotes and hard spaces in a block.
- **A row from before the list.** `storedJurisdictions(undefined)` must stay `["federal", "CA"]`. Those questions were never searched in Texas law.
- **`law split`** with a Texas row writes an empty `tx.db`, and `law fetch --jurisdiction TX` then leaves it alone (run). Split only what the old file holds.

## Confirmed

- **Run** on `454d830da`, on a copy with a bare Texas row: every "run" above. Of 96 tests in six files, 10 fail with it. With three small changes (the two questions in `jurisdiction.ts`, the named rows and the stored list in Cade) 3 still fail, and rightly: they list every jurisdiction, or miss the sidecar.
- **Run,** with no packages installed, so before against after: the desktop's type check gains three errors: `canonHost/libraryDb.ts:25`, `ui/LawReader.tsx:23`, `viewModels/lawPage.ts` (its call into `core/statuteCoverage.ts:157`).
- **Read:** the app reads a library that its kernel does not know as not installed (`libraryDb.ts:43`, `corpus.rs:357`), so it shows nothing new. No job in `gates.yml` fetches or syncs the law. `corpus check` reads only `corpus.db`. `law check` prints "not installed" for Texas. With `tx.db` installed and Texas in the list, the statute round's 6 places are shared by three, not two.

## Not checked

- **The pages.** The computer that wrote this could not open the site. What stands above about their history lines, notes, `(a-1)` and double texts is general knowledge. So are the publisher's name (`docs/texas.md` says "Texas Legislature"; use what the site prints) and the site's lack of a dated copy.
- The tests of the statute round and of `law fetch` with real files. Those with no list expect two statutes today, and three after this.

## Owns

`canon/src/law/` (new Texas files, and the lists above), `canon/src/jurisdiction.ts`, `canon/src/db/corpusStore.ts` (the format), `canon/src/workflows/statute.ts` (the name), `canon/scripts/corpus/law*.ts`, `canon/seed/law.manifest.json`, `sources/2025/law/state/tx/`, `.gitignore`, the two Cade files above, their tests. The facts about the library in `AGENTS.md` ("The law library"), `canon/README.md` and the `corpus` skill, no rule. In the desktop only what the type check and the citation need: the three places above and `lawReader.ts`.

## Overlaps

- **Job 43** owns the library in the app: the kernel's list, the switches, the Texas tab, its text. It touches `kernel/types.ts` and may touch `LawReader.tsx`. Both can be built at the same time. **Order for the maintainer: 43 first, then this one.** So put what this job needs in the desktop in a commit of its own. It falls away once 43 is in. 43 relies on the names above and on the shape of the unpublished entry. `lawLines.ts` indents by the leading number and does not know `(a-1)`: neither job changes that. It is a small pull request after both.
- **Jobs 48 and 49** may name the Texas profile. Cade's row says `state-tx`, after `state-ca`.

## Leave out

The rule in `federal/8958` and its comments. Other Texas codes, the Comptroller and court decisions. A choice of Texas in Ask. Searches by the filer's state. Any page, zip or database in git. A new `version` in the manifest.

## Check

- **Fail first:** the cases of the second table, the swallowed `(a-1)`, the duplicate id, a hit whose source is `texas`, and one test over all four sources that a printed citation parses back to itself.
- `npm run test:unit`, `npm run typecheck`, `npm --prefix desktop run typecheck`, `npm --prefix desktop test`, `lint`, `format:check`. No engine sample changes.
- **By hand, with `LAW_DB_DIR` on a scratch folder:** `law sync --doc tx-law-2025`, `law check`, the reads above, `law search "income from separate property" --jurisdiction TX`, then the same search with no jurisdiction: it asks for the federal file and gives no Texas hit. Without Ollama the sync writes all rows and ends with exit code 1. That is expected.
- Change one byte of a saved page and sync again: it must stop. Then `git status` must show no page.
