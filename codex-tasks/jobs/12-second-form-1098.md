# Job 12: a second Form 1098, after a refinance

**Marker line:** `Queue job: 12`. **Branch:** `codex-job-12`. **Waits for:** nothing.

**Owns:** `mortgage.ts`, `ingest1098.ts` and its skill, the mortgage lines of `federal/schedule-a`.

## Goal

Someone who refinanced or whose loan was sold gets one Form 1098 from each lender. On `main` the second replaces the first, so interest is lost with no warning. On the document base the second is refused. Count both.

## Success

- The interest and points of each form are added on Schedule A line 8a, and California follows.
- The debt limit does not count one loan twice. A refinance or a sold loan is one debt with two forms; a first and a second mortgage are two. Work out from Publication 936 which facts tell them apart, and ask only when the answer changes a dollar.
- A form read twice counts once. A corrected form replaces its own original.
- Points on a refinance are not all deductible in one year: ask or stop, never take them whole in silence.
- A return with one form is the same as before.

## Start

The **document base**.
