# Job 07: Form 1099-OID, bonds bought at a discount

**Marker line:** `Queue job: 07`. **Branch:** `codex-job-07`. **Waits for:** 03, which changes the same California question.

**Owns:** `originalIssueDiscount.ts`, `federal/schedule-b`, Cade's OID tool and skill.

## Goal

The interest on a Form 1099-OID gets on the return, federal and California. The code is finished and was checked three times, but it sits on a joined branch with other work. Take out what this form needs and nothing else, prove it, and make it one pull request.

## Success

- Your branch holds the engine part, the fact, Cade's tool and skill, the tests, and the samples `tylee` and `hopwil` with their PDFs. Nothing of Schedule K-1 or of another form.
- By hand first: a plain OID bond; a Treasury bond (California does not tax it); an amount that must be refigured because the bond was bought above or below its issue price; tax-exempt OID with another state's bonds; two payers; a form in a child's name.
- California's question about tax-exempt interest is **one** question over all forms, as job 03 leaves it. Not a second one beside it.
- Someone with only a Form 1099-INT gets the same return and questions as before.
- Name each shared file where your version differs from the joined one, and why.

## Start and limits

`form-1099-oid` is empty: it is only the base. The code is on `more-tax-documents` (`b2ac1013`). `docs-oid` (`1967fe82`) shows this form's own commits, but later fixes are only on the joined branch, so take the files from there. Start from the **document base** with `codex-job-03` merged in; that is `codex-base-07`.

Exception to "hands off": you add `ingest1099Oid.ts` and its test, which #4 changes on the joined branch. Take them as they stand on `more-tax-documents`, and name what #4 changes in them. For `3526/income.ts` and `540-2ez/qualification.ts`, the smallest change that works.

## Known

**Confirmed:** the empty branch; job 03's branch conflicts with the document base in five Cade files, among them `ingestShared.ts` and `ingest1099Forms.ts`. Where both sides have a way to take back an old answer, keep one.
**Said by its checkers:** Texas and California returns came out right against figures worked by hand. **Guess:** the joined version leans on Schedule K-1 code in a few places.
