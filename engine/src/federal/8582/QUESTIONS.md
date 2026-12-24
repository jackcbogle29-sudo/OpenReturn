# Form 8582 questions

Doubts the form and its instructions do not settle, with the default the
engine applies. Each item is under one of three headings: two texts that
conflict (decided, with a row in DECISIONS.md), work to do now or later, and
a change to how the engine works.

## Two texts conflict

1. **Part IX row rounding (found by the blind fill).** The instructions'
   example keeps cents ($782.50 and $2,347.50, `part-ix-2::b01`); the Form
   1040 instructions round each amount to whole dollars. The blind fill
   rounded each column (d) row half up ($783 and $2,348), so its rows total
   $3,131 against Part VII's $3,130. The engine gives the last row the
   remainder ($2,347, allowed $653), so the forms take the same allowed loss
   as Part VIII. DECISIONS.md 8582-1.

2. **A rental's Form 4797 Part I and Part II amounts in Parts IV and V.**
   Part IV's rule nets amounts on one form (`part-iv-2::b02`); Part IX keeps
   Form 4797 Parts I and II apart. The engine keeps them apart in every part.
   DECISIONS.md 8582-2.

3. **Law finding: separately identified deductions.** The regulation lists
   deductions "(A) Arise in a rental real estate activity ... in taxable years
   in which the taxpayer actively participates" among those identified
   separately (`cfr-26-2025::sec::s1.469-1t::f-2-iii-A`), as Publication 925
   does (`irs-pub-925-2025::sec::a-b-c-total::b03`). The form's instructions
   use Part VIII for a Schedule E activity "even if part of the loss is a
   current year Schedule E loss and part of it is a prior-year unallowed
   Schedule E loss" (`irs-8582-inst-2025::sec::part-viii-allowed-losses::b01`).
   The engine follows the instructions (DECISIONS.md 8582-3). For
   `docs/law-findings.md`.

## Should we do this now

4. **Which form holds a carried loss in Part IX.** Line 1a takes "the net loss
   plus any prior-year unallowed loss from the activity that's reported on the
   same form" (`irs-8582-inst-2025::sec::part-ix-activities-with-losses-reported-on-two::b02`).
   The rental fact holds one carried loss, with no form. Default: the
   activity's own schedule (Schedule E), where a rental's carried loss is
   normally deducted. Changes dollars: yes, the split between Schedule E line
   22 and Form 4797, not the total allowed. Not now: a carried loss by form
   is a new answer on the rental fact, worth adding when a taxpayer has one.

5. **Part VII's "form or schedule" for a Part IX activity.** Part VII asks for
   "the form or schedule and line number on which the loss will be reported"
   (`part-vii-allocation-of-unallowed-losses::b01`). Such an activity reports
   on two or more. Done: "See Part IX"; Part IX names each line. Parts VI
   and VIII print the one line when one form holds the loss ("Form 4797, line
   2" for a loss only on Form 4797). Changes dollars: no.

6. **Part IX ratios.** Column (c) has no printed decimal places; its total
   prints "1.00". Done: five places, as Parts VI and VII print them, the last
   form taking the remainder so the ratios total 1.00000. A form with 0 in
   column (b) prints 0.00000. Changes dollars: no.

7. **The printed ratio or the exact one (found by the blind fill).** Parts
   VII and IX multiply "each ratio in column (b)" or "each ratio in column
   (c)" by the amount shared (`part-vii-allocation-of-unallowed-losses::b02`,
   `part-ix-activities-with-losses-reported-on-two::b04`). Done: the printed
   five-place ratio, as the text names it; the last row takes the remainder.
   The exact ratio gives the same total and can move a dollar or two between
   rows on a large loss: one third of a $500,000 unallowed loss is $166,665
   with 0.33333, $166,667 exact.

8. **The copies.** "If you need additional lines for any of the Parts IV
   through IX, you can either attach copies of the applicable pages of Form
   8582, or your own schedule" (`line-3::b01`), and one copy of Part IX for
   each activity (`part-ix-activities-with-losses-reported-on-two::b02`).
   Done (`copies.ts`): copy n prints rows 5n + 1 to 5n + 5 of Parts IV to VIII
   and the nth activity of Part IX, on the pages that have one. The text gives
   no rule for the totals: Parts I to III and the total rows print on the
   first copy only and take every activity, as Form 4797's do. Pages 2 and 3
   have no place for a name, so the copies stay in page order behind the form.
   Changes dollars: no.

9. **A sale whose activity is not answered.** Form 4797 asks for the
   activity of each sale; until then its amount is on no Form 8582 row.
   Done: Form 8582 does not wait on it; Form 4797 lists the answer. Changes
   dollars: no once answered.

10. **Schedule 1 line 10 with a Form 4797 gap (found with mierin).** While
    Form 4797 lines 7 to 18b were a gap, Schedule 1 line 4 was a gap, and line
    10 added it as 0. Line 10 is the same gap when line 4 is one
    (`schedule-1/bindings.ts`). Since Proposal A, mierin's line 4 is −785 and
    line 10 is 0.

11. **A K-1 next to a rental that sold property.** Done (2026-12-24). The K-1
    stage runs before Form 4797 is figured, so it takes each rental's gain or
    loss from the sale facts (`rentalRows.ts`, `4797/saleAmount.ts`), a loss in
    full as Parts IV and V do. Still a gap ("the return's other passive
    activities are not known"), for a losing passive K-1 only: a sale Form 4797
    cannot figure, a basis raised by the Form 8582-CR election, and a like-kind
    exchange of a rental.

12. **Form 4797 takes the allowed loss (Proposal A, done 2026-12-02).**
    "Enter any allowed losses for Form 4797 ... on the appropriate line ...
    enter 'PAL' to the left of the entry space"
    (`how-to-report-allowed-losses::b05`). Form 4797's rows and lines 7 to 18b,
    and Schedule 1 line 4, read this form's allocation at evaluation through
    `4797/passiveLimit.ts`, which calls `lossAllocation` and the gaps of
    `formGaps.ts`: one computation of the limit. Line 6 leaves a passive
    activity's Form 4797 amounts out (done 2026-12-24, `form4797Income.ts`):
    Form 4797 is figured again without its properties, and the difference
    comes out of Schedule 1 line 4 and Form 1040 line 7a. Still a gap
    (`magiGap.ts`): a passive loss that this form limits, since Schedule 1 line
    4 then reads line 9; a self-rental's sale; and a passive loss without which
    line 7 is a gain.
    The gaps that remain are listed in `4797/QUESTIONS.md` item 22.

## Pattern change: proposals for a discussion

A. **Form 4797 takes the allowed loss.** Done 2026-12-02: item 12.

B. **Rows past five on more copies.** Done 2026-12-23: item 8.

C. **More forms for Part IX.** Before: the engine puts a rental's own schedule
and Form 4797's two parts on the form; a passive Schedule C or F business,
a K-1's section 1231 item (box 10) and passive capital losses are gaps
before Form 8582. After: each becomes an `OtherForm`, as the instructions
keep apart Schedules C, E and F, Form 8949 Parts I and II (28% rate and
other losses), Forms 4684 (Section B), 4797 and 4835
(`part-ix-activities-with-losses-reported-on-two::b01`).

## Second opinions

- **PolicyEngine-US 2.155.7 (commit edf32cac4b):** it does not model Form 8582. Its README of above-the-line deductions lists section 469, but no
  variable applies the passive limit: rental and partnership losses are bare
  inputs that go straight to the section 461(l) limit
  (`limited_business_loss.py`). Nothing to compare for Parts I to IX.
- **Other projects:** the repository names no other reference implementation
  for this form.
- **Blind fill (13 cases):** no rule changed. Differences were blank against
  0 on empty lines, Part IX row order where the blind fill left a slot for a
  form with no loss, and the rounding in item 1.

## Confidence

| Field group                              | Confidence                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------- |
| Header, Part I, Parts II and III         | stated rule (rules and tests from before this change)                            |
| Parts IV and V with Form 4797            | published example (part-iv-2::b01–b02); DECISIONS.md 8582-2                      |
| Parts VI and VII                         | published example (Pub. 925 Terry; the Form 8949 example)                        |
| Part VIII                                | stated rule; the Form 8949 example's $870                                        |
| Part IX columns (a) to (e) and totals    | published example (part-ix-2::b01), whole dollars (8582-1)                       |
| Part IX form lines and carried-loss form | own reading (items 4, 5)                                                         |
| Part IX copies                           | stated rule (b02)                                                                |
| Rows past five                           | stated rule (line-3::b01); the totals on the first copy are our reading (item 8) |
