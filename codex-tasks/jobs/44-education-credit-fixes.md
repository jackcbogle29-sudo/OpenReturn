# Job 44: two fixes on the education credit pull request (#1220)

**Stands:** the maintainer reviewed #1220 in full, closed it for now, and named two edge cases. Both are real. **Branch:** `education-credit-for-students-on-the-return` (head `a7c59f7ec`). Merge the maintainer's `main` at `454d830da` into it first, as an ordinary merge: it is clean. **Base:** `codex-base-44`. **Marker line:** `Queue job: 44`. **Waits for:** nothing.

## Goal

A family that may take an education credit gets it, and is never stuck on a question that has no accepted answer. Today a "no" for one student can be refused for ever, because the number the school printed also stands on the return. That blocks the credit of every other student. And when two records fight over one student, the row the database gave first shows up on the draft and decides what is asked.

## The rule

- **Who:** "you, your spouse, or a dependent you claim on your tax return" (Form 8863 instructions, who can claim; 26 U.S.C. 25A(f)(1)(A)). The number that counts is the one on page 1 of the return (line 21), not the school's.
- **A no is always allowed, also for someone on the return.** 26 U.S.C. 25A(e): "A taxpayer may elect not to have this section apply with respect to the qualified tuition and related expenses of an individual for any taxable year." The engine may ask whether the no is still meant. It may not refuse it.
- **A wrong or shared number** on a Form 1098-T is a reason to ask once. It gives no credit and takes none away. Schools may print only the last four digits, so a match by chance is possible.
- **Never without a word:** a credit lost, a credit or a statement counted twice, a question no answer can close.

## Success

All from the sample `lini` (head of household, wages 50,000, claims Mira, Owen and Dara; Dara is the student). By hand: Dara's costs are 2,100 + 2,200 + 250 = 4,550, capped at 4,000, so 2,000 + 25% of 2,000 = 2,500. 40% is refundable: line 29 is **1,000**, Schedule 3 line 3 is **1,500**. A second student with the same costs doubles that to 2,000 and 3,000, but the tax is 2,825 (26,375 taxable), so **2,000** and **2,825**.

"Soren" is a stranger to the return with a Form 1098-T. "Confirmed no" is the new answer below.

| # | Case | Expected (by hand) | Today (run) |
| --- | --- | --- | --- |
| 1 | Soren, and the school printed the filer's whole number. Confirmed no | 1,000 / 1,500, ready | `false` never settles it. Both lines blank for ever |
| 2 | The same, masked, last four equal to Mira's. Confirmed no | 1,000 / 1,500, ready | The same |
| 3 | Dara, her own statement, and the filer wants no credit for her. Confirmed no | No Form 8863, both lines blank, ready | The same |
| 4 | Mira has a statement of her own and the filer declines hers. Dara stays | 1,000 / 1,500, ready | The same |
| 5 | A plain `false` for Dara, recorded before she was a dependent, and now she is one | Asked again | Asked again. Keep it |
| 6 | A confirmed no, then the 1098-T is corrected to Dara's number, or somebody else on the return now has the matching number | Asked again | No such answer yet |
| 7 | A plain `false` and a number that is nobody's here | Ready, as now | Ready |
| 8 | Two records with Dara's number, in both row orders | Both asked, neither in Part III, same result in both orders | Both asked. Part III prints whichever row came first |
| 9 | Three records: A and B share a number, B and C share a statement. All six orders | All three asked, none in Part III | Only two of the three are asked in four of the six orders |
| 10 | Case 9 after B is answered `false` | A and C count: 2,000 / 2,825 | The same amounts |
| 11 | Case 8 plus Mira as a student in her own right | The pair is asked, Mira is in Part III, totals wait. After one `false`: 2,000 / 2,825 | After the `false`: the same amounts |
| 12 | One student who lists the same statement twice | 1,000 / 1,500, nothing asked | The same. Keep it |
| 13 | Case 8 for a filer whose only earlier denial was this credit | Form 8862 stays on the return, its line 2 box blank while the question is open. After one `false`, the box is checked and Part IV lists Dara | Stays. It would leave with the plain fix, see Traps |

## Structure

**Point 1: an explicit, confirmed no. Not "let `false` settle always".** The check on `false` was put there on purpose: a no given while the student was not on the return goes out of date when the student is added. With an unconditional `false`, case 5 turns into "ready" with the refund at 6,903 in place of 9,228 and nothing asked, and the test "claimed after a false" fails. So keep `false` for the plain case, and add the answer that is missing.

- The branch already has the pattern: `confirmedTinMismatches` (`engine/src/facts/kinds/educationCredits.ts:109`) names, for each statement, the number printed and the number on page 1, and is asked again when either changes. Give the no the same evidence, under the same student key. One shape that worked in a trial: `{ leftOut: { [form1098TKey]: { studentTin, studentSsn } } }`, with `studentSsn` the full number on the return that the statement matches. The name is yours.
- `studentsOnReturn.ts:123-130`: the statement is settled when the answer is a no and either nothing matches, or the match is the one confirmed. Use one comparison for both confirmations, not a second copy of `conflictsWithStatement`'s last two lines.
- `getEducationCreditStudentFacts` (same facts file, line 208) must not return the new no as a student.

**Point 2: two passes** (`studentsOnReturn.ts:99-119`), as the maintainer suggests. First collect the students whose number is on the return and agrees with the statement. Then leave out every one that shares a number or a statement with **another student** in that list, and ask about each. The rest keep their recorded order.

**Form 8862 line 2** (`engine/src/federal/8862/claims.ts:89`): no American opportunity student in Part III means "not claimed" only when no student is still open. `8867/resolveInfo.ts:33-34` already asks both.

**Cade** (`cade/src/skills/form1098T.ts`, "Whose student" and "Different student TIN"): when the key is listed again after a `false`, the number on the statement is on this return. Say whose. Then three ways: it is that person's statement and they want the credit (record the answers); it belongs to someone else (confirmed no); it is that person's and the filer wants no credit (say what they give up, then confirmed no). Only on the filer's own yes. Keep "combine the schools" first for a second record of one student, so no school's costs are lost with a no. Add one sentence: when a dependent is added later, or the return becomes joint, look again at each student answered no.

**`QUESTIONS.md`, items 11 and 19:** the two kinds of no, 25A(e), and the limit named under Leave out.

## Traps

- **Counting mentions, not students.** Read literally, "a statement key that appears more than once" also catches one student who lists the same statement twice. That is a new deadlock: case 12 loses its 2,500. No test on the branch would notice.
- **A blank statement key is not a statement.** Two students with `form1098TKey: ""` are in conflict for ever today. The other function in the file already skips a blank.
- **The new no is an object.** Today any object under the key without `institutions` stops the whole evaluation ("Cannot read properties of undefined").
- **The plain two passes push Form 8862 off the return** while the question is open (case 13), because `americanOpportunity` turns false. That is why `claims.ts` is in this job.
- **A test on this branch checks nothing any more.** `engine/tests/unit/federal/8867/form.test.ts:289` (8867-F1, credit gone at Form 8863 line 4 = 0) takes the student's dependent record away. Since this branch she is not on the return, line 4 is blank, and the box is false for the wrong reason. It fails once `claims.ts` waits. Don't bend `claims.ts` back: make the student the filer (her number on the student record, no number on the 1098-T, `student_loan.claimed_as_dependent` false). Line 4 is 0 again and every line of the test holds.
- **Keep the field names ending in `Tin` and `Ssn`.** `desktop/src/core/filedReturn.ts:97` finds numbers to remove by name (`studentTin`, or a name that ends in `ssn`).
- **An ITIN still counts for 2025** ("or other TIN, if applicable", line 21), though the current text of 25A(g)(1) speaks of a Social Security number.
- A student left out can still owe the recapture question (Form 1098-T box 4). That test stays.

## Confirmed

**The maintainer's points.** Point 1: right, all three of his examples deadlock. Cade has no way out: `must_file_8863` = false also throws away Dara's 2,500, and none of his tools deletes a fact. The filer could delete the 1098-T fact by hand in the Ledger, which also drops its box 4 question. Point 2: right about the leaked row, Part III, the questions and the missed C. One nuance: Form 8862 Part IV prints no one while the question is open, since its line 2 box waits. No amount is wrong today either, because the totals wait.

**Run** on the merged branch: every "Today" amount and question, and the 27 tests of `studentsOnReturn.test.ts` pass. They also pass with two passes and with the literal count, so they cover neither fault. **Run on a trial of this structure:** every "Expected" cell; the tests of Forms 8863, 8862, 8880 and 8936 pass, and those of 8867 but for the one named above, whose lines hold with the filer as student; the four samples with a student (`lini`, `perrin`, `maigan`, `bashere`) give the same forms, field by field.

**Read:** 25A(a), (e), (f), (g) at uscode.house.gov; the 2025 Form 8863 and 2025 Forms 1098-E and 1098-T instructions at irs.gov. Refunds in this file are engine figures, not worked by hand.

**Not checked:** a turn with a model; the block id of 25A(e) in the app's library (likely `usc-26-2025::sec::s25a::e`); the full sample suite, PDF fill, typecheck and lint.

## Owns

`engine/src/federal/8863/`, `engine/src/facts/kinds/educationCredits.ts`, `engine/src/federal/8862/claims.ts`, `cade/src/skills/form1098T.ts`, and their tests (`8863/studentsOnReturn.test.ts`, the one fixture in `8867/form.test.ts`, `cade/tests/unit/tools/ingest1098T.test.ts`). **Overlaps:** none with jobs 42 to 49 that I found.

## Leave out

- **A stale no the number can't show.** `false`, then the student becomes a dependent, but the statement has no number, a wrong one, or four digits that two people on the return share: nothing is asked today, and the credit is gone. The engine has only the name to go by, and item 19 decides that a name does not decide. Write the limit in `QUESTIONS.md`; the new sentence in the skill covers the talk. Name it in the pull request.
- A filer who is claimed by someone else and has two records of their own studies is now asked about the records before the form leaves the return. One answer closes it. No extra code.
- Which school a cost belongs to, and any check of names.

## Check

1. First the tests for cases 1 to 4, 8 (both orders), 9 (all six) and a blank statement key: they must fail on the merged branch. Cases 12 and 13 pass today. Add them too: they fail when the two passes are built the plain way.
2. Then `studentsOnReturn.test.ts` in full. "Claimed after a false" and "false still leaves out a statement for a student the filer does not claim" stay as they are.
3. The unit tests of Forms 8862, 8863, 8867 and 8880 and Cade's `ingest1098T.test.ts`; then every gate in the queue's list, `test:inputs` and `test:pdf` for the four samples above.
4. The pull request text says what the filer sees: one question, three answers, and that none of them can get stuck.
