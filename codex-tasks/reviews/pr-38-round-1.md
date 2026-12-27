# Pull request #38, a nonresident's California return: round 1

**On hold, withdrawn as work to finish.** Its findings stay true and are kept for later: see [job 33](../jobs/33-texas-engine.md).

Reviewed at `3955c6087`, branch `codex-job-33`. Push the fix to that branch. Job 34 is built on it, and [pr-39-base-update.md](pr-39-base-update.md) brings the fix there once this note is answered.

**Close with:** `Review answered: pr-38 round 1`

The job's table holds. All 361 samples are as before except `becerra`, a nonresident with a California rental, who is now asked about Form 540NR. That is right. Residents and part-year residents are the same, also with the Form 540 answer taken out.

The rest comes from one thing. On `main`, a nonresident with no Form 540 answer was always asked something. Now only the signs in `mustFile.ts` ask, so a sign that is missing there ends in "ready" and silence. The cases use `falendre` with `must_file_ca_540` taken out, unless another sample is named.

1. **Records that name California are not noticed.** Each of these is ready with no question. On `main`, each asked.
   - A business on Schedule C with a California address. `sarene` and `haviar` as nonresidents, with the three filing answers taken out: a machine shop and a fruit processor, both in California. `sarene` also paid California $5,000 of estimated tax.
   - California payments above 0: `ca_payments.estimated_tax`, `ca_payments.prior_year_overpayment_applied`, `ca_payments.extension_payment`, and withholding on Form 592-B or 593.
   - California tax withheld on a 1099-DIV (boxes 14 and 16) or a 1099-G (boxes 10a and 11).
   - A W-2 with CA in box 15 and boxes 16 and 17 blank.

   **Success:** each asks `must_file_540nr` once, also when `must_file_ca_540` is answered no, as the California rental does. An amount of 0 asks nothing. A state box that is blank or names another state asks nothing.

2. **Property or a business with no place on record.** Ready with no question, or no California question: a farm, farm rent (Form 4835), a business with no address, an installment sale, a like-kind exchange and a sale of business real estate (Form 4797). They are as unknown as a K-1 or a sale of land, which do ask.
   **Success:** they follow the job's rule for "a record that doesn't say where": ask once if neither California answer is given, and nothing once `must_file_ca_540` is no. A business with an address in another state asks nothing. Never guess from free text.

3. **A nonresident whose Form 540 answer is yes loses the return and keeps its schedules.** `haviar` with residency `non_resident`, `must_file_ca_540` yes and no Form 540NR answer: ready, no question, and Schedule CA, Schedule P, Schedule S and FTB 3814 file with no Form 540 and no Form 540NR. On `main` Form 540 filed. It happens when someone corrects the residency after that answer.
   **Success:** the yes asks `must_file_540nr`. With that answered no, no California form files.

**Pull request #37** has its own small note, [pr-37-round-1.md](pr-37-round-1.md), on its own branch.

**Not for this round:** wages for California work days, or shares that vested, when the W-2 has no California box. No record can show them, so Cade has to ask. Job 34 has that question.
