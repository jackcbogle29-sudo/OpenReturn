# Job 60: a nonresident is asked one thing about California, and a no ends it

**Where it stands:** new. It replaces job 33, whose branch and review note are background only. **Branch:** `codex-job-60`. **Base:** `codex-base-60`, the head of `codex-job-49` (written against `83985b948`). **Marker line:** `Queue job: 60`. **Waits for:** nothing to start. It goes to the maintainer after jobs 48 and 49 are merged. **Job 61 waits for this one.**

This is number 1 of the build list in `docs/texas.md` (issue #1227). The maintainer keeps it to a small fix. A nonresident's California income is his issue #1235.

## Goal

A person who lived outside California all year, with no California income, gets no California form. The engine asks about California once, in words that fit them. It goes by the residency decision `decisions.scope.ca_residency` = `non_resident`, never by the address.

**The rule.** Nothing on file is not proof of no California income. So a nonresident says it: a new decision, `decisions.scope.has_ca_source_income`, true or false. False is the proof. It takes the place of today's question about Form 540, which is the residents' form. What the engine reads on the records outranks it.

## Success

The expected column comes from the 2025 Form 540NR booklet: "Use Form 540NR if either you or your spouse/RDP were a nonresident or part-year resident in taxable year 2025" (`ca-540nr-booklet-2025::sec::which-form-to-use::b01`), and "If you are a nonresident of California and received income in 2025 with sources in California, go to Step 1" (`::do-i-have-to-file::b01`). "Today" was run. Short names: **statement** is the new decision, **540** is `must_file_ca_540`, **540NR** is `must_file_540nr`. Rows 1 to 8 start from `falendre`, a Texan, with 540 taken out.

| # | Nonresident return | Expected | Today |
|---|---|---|---|
| 1 | Nothing said about California | Asks only the statement | Asks 540 |
| 2 | Statement false | Ready. No California form. Form 1040 line 24 stays $25,361 | Asks 540 |
| 3 | Statement true | Asks only 540NR | Asks 540 |
| 4 | A W-2 with CA in box 15 and $50,000 in box 16, nothing said | Asks only 540NR | Asks 540 and 540NR |
| 5 | Statement false, and that W-2 comes later, or a stated California amount above 0 | Asks only 540NR | Asks 540 and 540NR |
| 6 | 540NR answered no, with or without that W-2 | Ready. No California form | Asks 540 |
| 7 | A rental in Fresno, nothing said | Asks only the statement | Asks 540 |
| 8 | 540 answered no, statement missing (every sample of a nonresident) | As today | Ready, or asks 540NR if a record shows California |
| 9 | `haviar` made a nonresident, with the 540 yes from before the correction | Not ready. Asks the statement, and 540 again | **Ready, with Form 540, Schedules CA, P and S and FTB 3814: a resident's return, and no word** |
| 10 | Row 9 with 540 corrected to no and the statement false | Ready. No California form | Ready. No California form |
| 11 | Joint: `androl`, both in Texas, 540 taken out, statement false | Ready | Asks 540 |
| 12 | Row 11 with CA in the spouse's W-2, $40,000 in box 16 | Asks only 540NR | Asks 540 and 540NR |
| 13 | Full-year resident, part-year resident, or no residency decision | Exactly as today, also when a statement is on file | |
| 14 | The 362 sample returns as they are | Exactly as today | |

## Structure

- **The key and its meaning:** `engine/src/facts/kinds/caResidency.ts`, beside `CA_RESIDENCY` (line 20). The comment says what false covers: all the income on the return, also the spouse's on a joint return.
- **The rule:** `engine/src/state/ca/540nr/mustFile.ts`, in the two functions that decide who files, and nowhere else. `form540NRMustFile` (line 206) asks 540NR when the statement is true, as for a record that shows California. With no record, no statement and no 540 no, it waits on the statement: the same result shape with that key. `form540MustFile` (line 265) gives false for a nonresident with no 540 answer, and asks 540 again when a nonresident has a yes.
- **The reason on the form** names the answer it rests on. Today's text for a nonresident who doesn't file says only that no amount was seen.
- **Cade's table of jurisdictions:** one row, `CA`, in `cade/src/workflows/reviewDecision/jurisdictions.ts` beside line 34. A test there fails for a key with no row.
- **The sample `falendre`** states the new answer in place of 540, so one sample runs the way job 61 records it. Its expected lines stay.
- **The words:** items 3 and 4 of `540nr/QUESTIONS.md` and the comments above both functions. They say today that a nonresident with nothing on file has nothing to tax.
- **From the old branch** `codex-job-33`: the shape of `nonresident.test.ts` (whole return, federal lines compared) and the case of the kept yes in `sourceReview.test.ts`. **Drop** the rest: every search for rentals, businesses, K-1s, sales, payments and blank boxes, and their tests.

No new exception is needed in the import test, and the Texas profile stays empty. The rule is California's, so it belongs in `state/ca`.

## What job 61 records

| When | Key | Value |
|---|---|---|
| The person, and the spouse on a joint return, lived outside California all year | `decisions.scope.ca_residency` | `"non_resident"` |
| They said that no 2025 income came from California | `decisions.scope.has_ca_source_income` | `false` |
| They said that some did | the same | `true`. The engine then asks 540NR, and Cade stops there (#1235) |
| They are not sure | the same | Nothing. The return stays open |
| 540 is asked again after a corrected residency | `decisions.scope.must_file_ca_540` | `false` |

- **Never 540 no or 540NR no in place of the statement.** Row 8 takes 540 no as settled, and row 6 stays quiet when a California W-2 comes later.
- **Ask every nonresident, not only when the engine asks.** A no from a time when they counted as a resident hides the question (run: ready).
- **On a separate return, ask about the spouse's California income too.** In a community property state half of the spouse's pay is the filer's, and the booklet says "Both spouses will have California source income" (`::filing-status::b01`).

## Traps

- **540 no can't be the statement.** It is true for every nonresident, whatever they earned, and Cade's table tells him to record it for anyone who is not a full-year Californian. It still has to count as today: 244 samples rest on it.
- **540NR no can't be the statement either.** It has to settle a California W-2 for good, or that question never ends. As a first answer it would hide the next W-2.
- **Giving Form 540 a plain false in row 9.** About 50 California form folders name the 540 decision itself, not whether Form 540 files. With the yes still on file they file with no return above them. Asking 540 again clears them all at once. Schedule CA still shows until it is answered, and the return is not ready.
- **Form 540NR is undecided in row 1, not false.** Four cases in `540nr/mustFile.test.ts` give only the residency and expect false. Give them the statement. The other 36 there and in `form.test.ts` pass as they are.
- **The order in `form540NRMustFile`:** its own answer, then the records and the credit recapture, then the statement.

## Confirmed

**Run, on a prototype of this shape (about 25 lines):** every row above.

- Every sample with each mix of residency, 540, 540NR and Form 540 2EZ answers, 26,426 in all: the two functions differ from today only for a nonresident whose 540 is yes or missing.
- All 362 samples made nonresidents with no California filing answer: today 268 ask 540, and 94 ask 540 and 540NR. After, the 268 ask only the statement and the 94 ask only 540NR.
- The same 362 with 540NR no: no California question on any, the federal forms as before, 322 ready as before. So no California form asks a nonresident something of its own.
- 17 of those, all residents in truth, still file a California form, because their own answers name one: Schedule CA, FTB 3803 and Schedule X by a decision, FTB 3504, 3840, 3872 and Schedule RDP by a fact. For the 12 of them tried, today is the same. None of the 248 samples of nonresidents files one without Form 540NR.
- The import, import cycle and registry tests pass with no new exception.

**Read:** the booklet lines quoted here. The app lists open decisions by their key ("Still Needed", `desktop/src/ui/inspector/ReturnInspector.tsx:127`), so a Texan reads `must_file_ca_540` there today and `has_ca_source_income` after. The question in full words is Cade's.

**Not checked:** R&TC 17951, which the code cites for source income (read it before you cite it), typecheck, lint, PDFs, the full input suite, and the issue pages themselves.

## Owns

`engine/src/state/ca/540nr/mustFile.ts`, its `QUESTIONS.md` and tests, the key in `caResidency.ts`, `falendre`'s decisions, one row in `jurisdictions.ts`.

**Overlaps:** fork #49 (job 45) changes two other lines in `mustFile.ts`. Fork #46 (job 42) changes other rows of `jurisdictions.ts`. For job 62: while the statement is missing, Form 540 is "not filing" and Form 540NR is "undecided". Today it is the other way round. Job 63 is not touched.

## Leave out, and name in the pull request

- Noticing records that the engine doesn't read today, like row 7's rental with a no, a K-1, a business in California or a California estimated payment (#1235). After this job the question covers them, since the person is asked.
- A part-year resident is still asked both 540 and 540NR. A nonresident with a Form 540 2EZ yes still gets that form's named gap.
- Cade's wording and instructions (job 61), and any screen (job 62).

## Check

- **Fails first:** rows 1 to 7, 9, 11 and 12, as whole returns through `pendingInputs` and `readyToFile`. For row 9 also the list of forms that file.
- **Must not move:** row 13 for `alex`, `pritalle` and a return with no residency, with the statement false and true.
- **Run:** every sample, the `state/ca/540nr` tests, `boundary.test.ts`, Cade's `reviewJurisdictions.test.ts`, and the full `npm run test:inputs`, which takes away one answer at a time.
- **In the pull request,** tell the maintainer in one sentence why one question stays: without it a Texan with a California rental would be finished with no word.
