# Job 34: Cade asks where the person lived first, and accepts a full-year Texan

**Closed. Replaced by [job 61](61-texas-cade.md).** What follows is kept as background.

**On hold.** Don't work on this until a new note says so. The split by state comes first, and Cade's part then becomes a skill for each state.

**Marker line:** `Queue job: 34`. **Branch:** `codex-job-34`. **Waits for:** 33.

**Owns:** `cade/src/mastra/agents/cade.instructions.ts`, `cade/src/mastra/deductions/lifeQuestions.ts`, and their tests.

**Read first:** [docs/texas.md](https://github.com/jackcbogle29-sudo/openreturn/blob/texas-findings/docs/texas.md) on the branch `texas-findings`: "What OpenReturn does with a Texan today" and "What makes Texas unique". This is number 2 of its list.

## Goal

Cade asks where the person lived in the tax year before he asks anything about California. A person who lived in Texas all year gets a federal return from start to end, and no California question. A Californian's conversation stays as it is.

## What success looks like

- **Where, first.** The question comes before the first California one, and once. A Texas address suggests the answer, and the person confirms it. An address alone never decides. On a joint return it covers both spouses.
- **Texas all year:** Cade records `non_resident`, prepares the federal return, and says in one sentence that Texas has no income tax return. He asks no California question: no estimated payments to California, no use tax, no county, no California vehicle. That holds in the deductions conversation too, where the question about a vehicle registered in California comes today for everyone.
- **He still looks for California income:** one plain question to the Texan, whether any income came from California (work there, a rental, a business, a sale). If yes, he says that the California nonresident return is not something he can finish yet, as he does today for what he can't do, and never that none is due.
- **Anyone else** is as today: a part-year resident, a couple of whom one is a Californian, and a person from another state that has a return of its own.
- **He promises only what works.** A Texas couple who file separately with shared income are not in this step, nor is sales tax. The document lists them for later.
- **Texts that a Californian's return depends on** read the same as before. Show that with the tests that hold the instructions, and quote the changed passages in the pull request.

**Enough:** the instructions, the vehicle question, and the tests. No new tool, and no model run: say in the pull request that no real model has been asked.

## Start

**Job 33 is being corrected.** This job is ready for its review only once it holds the corrected job 33: see [the note](../reviews/pr-39-base-update.md). Cade's own part can go on meanwhile.

The head of `codex-job-33`, because Cade's part rests on the engine's. Push that commit as `codex-base-34`. The maintainer's open pull requests #1203, #1204, #1219 and #1225, and #29 on this fork, change `cade.instructions.ts` too, so keep the edits few and close together. `cadeDeductions.instructions.ts` is in the hands-off list. If its wording has to change, write that in the pull request.

## Known

**Confirmed by reading** at `ab6820b9b`: his instructions accept only a "California resident, full calendar year", and let him record only `full_year`. The vehicle question has no condition. **A guess:** that `lifeQuestions.ts` can know the residency without a larger change.
