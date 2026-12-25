# Job 07: Form 1099-OID, bonds bought at a discount

**Marker line:** `Queue job: 07`. **Branch:** `codex-job-07`. **Waits for:** 03, which changes the same California question.

**Owns:** `engine/src/facts/kinds/originalIssueDiscount.ts`; `engine/src/federal/schedule-b`; `engine/src/federal/1040/taxExemptInterest.ts`; Cade's `ingest1099Oid.ts` and `form1099Oid.ts`.

## Goal

A bond or CD bought below its face value earns interest each year that nobody pays out. Form 1099-OID reports it, and the maintainer's app can't read the form, so that income is missing. The code is finished, but it sits on a joined branch with other work. Take out what this form needs and nothing else, prove it, and make it one pull request.

## Success

By hand first, from Publication 550 and the form's instructions.

| # | Case (2025) | Right result |
| --- | --- | --- |
| 1 | A corporate note: box 1 1,260, box 2 450, box 6 84 | Schedule B lists 1,710 and takes off 84 as "OID Adjustment": **1,626** of interest |
| 2 | An inflation-protected Treasury note: box 8 2,914.50, premium on the 1099-INT 1,903.25 above a coupon of 1,187.50 | Taxed by the IRS, not by California. Premium beyond the coupon also cuts the OID |
| 3 | A New York bond: box 11 812.40, box 6 62.40 | Form 1040 line 2a **750**. California taxes the 750, once the person says so |
| 4 | A CD closed early: box 1, box 3, box 4 | Interest, the penalty on Schedule 1 line 18, and the tax withheld |
| 5 | A stripped Treasury bond bought later: box 8 1,480, the broker's figure from the purchase price 1,105.60 | 1,105.60 counts. The person is asked whether the printed amount is right |
| 6 | A corrected form; the same form twice; two bonds at one broker; two brokers | Each bond once, and old answers go stale |
| 7 | A form in a child's name | The child's income, not the parents' |
| 8 | Only a Form 1099-INT | The same return and questions as before |

**Enough:** 1 to 8, with the samples `tylee` (1 to 4) and `hopwil` (5) and their PDFs. A bond with contingent payments, a REMIC, and a foreign-currency bond may be named stops.

California asks **one** question about tax-exempt interest over all forms, as job 03 leaves it. This job makes the new form count in it and adds no second one.

## How it fits together

`ingest-1099-oid` writes one fact for each bond (`account.<slug>.oid.<id>`), with box amounts as printed. `interest.oid_as_printed` asks once for all bonds whether the printed amounts are the ones to report, and a "no" asks for each bond. `schedule-b/oidRows.ts` and `bondPremium.ts` build the rows, `taxExemptInterest.ts` adds the tax-exempt part to line 2a, and Schedule CA line 2 takes it from there.

## Direction, not a plan

Take the files from the joined branch, not the commits: later fixes exist only there. Then remove every line that serves another form. Measure it: each shared file that you change should differ from its base only by what this form needs, and the pull request names each one with its reason. Where job 03 and the document base both have a way to take back an old answer, keep one, the one that needs no list of tools. Rejected: building from `docs-oid`, whose own commits are cleaner but older.

## Start and limits

`form-1099-oid` is empty: it is only the base. The code is on `more-tax-documents` (`b2ac1013`). `docs-oid` (`1967fe82`) shows which files are this form's. Start from the **document base** with `codex-job-03` merged in, and use that as `codex-base-07`.

Exception to "hands off": you add `ingest1099Oid.ts` and its test, which #4 changes on the joined branch. Take them as they stand on `more-tax-documents`, and name what #4 changes in them. For `3526/income.ts` and `540-2ez/qualification.ts`, make the smallest change that works.

## Traps

- On the joined branch each Schedule K-1 has its own answer about tax-exempt interest. That rule must not come along.
- A fund that fails the 50% rule is taxed whole by California, its California bonds too. A checker found the joined branch's question worded for bonds only.
- Rows print cents and the form prints whole dollars. The rows must still add up to the subtotal.
- Box 2 beside box 8 is Treasury interest, which California does not tax.

## Known

**Confirmed by running, on `b2ac1013`:** `tylee` gives line 2a 750, line 2b 4,684, Schedule CA line 2 column B 2,199 and column C 750. By hand line 2b is 6,670.55 - 84 - 1,903 = 4,683.55. `hopwil` gives line 2b 1,418 and column B 1,106.

**Confirmed by reading:** job 03's branch conflicts with the document base in five Cade files: `scheduleK1.ts` (the skill), `ingest1099Forms.ts`, `ingestScheduleK1.ts` and its test, and `ingestShared.ts`. In `schedule-b`, what refers to Schedule K-1 is on `main` already.

**Said by its checkers:** three rounds, the last with nothing critical or high, against figures worked by hand for Texas and California.

**Not proven:** anything on a branch with this form alone.
