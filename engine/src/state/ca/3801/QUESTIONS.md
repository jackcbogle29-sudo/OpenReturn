# FTB 3801 — open questions

Each item is a place where the form and its instructions do not settle a rule.
It gives the source text, the default the engine applies, and whether the
default changes a dollar amount.

## 1. Who files: a federal loss on a property that has only California gains

- Source: "Form FTB 3801 is filed by individuals ... that have losses
  (including prior year unallowed losses) from passive activities"
  (`ca-3801-inst-2025::sec::b-who-must-file::b01`). Schedule CA line 5: use
  FTB 3801 with "one or more passive activities that produce a loss"; use FTB
  3885A for "passive activities that produce gains"
  (`ca-540-sched-ca-inst-2025::sec::line-5-rental-real-estate-royalties-partnerships-s-corporations-trusts-etc::b01`, `::b02`).
- The gap: a property can have a federal loss (federal Form 8582 limits it)
  and a California gain (lower California depreciation). Read as written,
  neither text files the form then (no California loss; a passive gain goes
  to FTB 3885A). But FTB 3885A alone adds back only the depreciation
  difference, not the part of the federal loss that Form 8582 disallowed, so
  Schedule CA line 5 would be wrong. A person decides; the engine keeps its
  default. No scenario covers this case (unit test only).
- Default: the form files for a passive property with a California loss or
  carryover, and also with a federal loss or carryover on a property that is
  passive federally. Its Schedule E worksheet then sets line 5.
- The exception (only rental real estate whose loss the special allowance
  takes in full) is not modeled: Part II allows the whole loss, so filing then
  changes no amount.
- Changes dollars: yes, Schedule CA line 5 in the federal-loss case.

## 2. Line 8 limit for married/RDP filing separately who lived apart

- Source: the form's line 8 says "Do not enter more than $25,000". The
  California text changes only line 5 to $75,000 ("Line 5",
  `ca-3801-inst-2025::sec::part-ii::b01`) and says "Get federal Form 8582 for
  line instructions". Federal line 8: "Don't enter more than $12,500 ... if
  you're married filing a separate return and ... lived apart"
  (`irs-8582-inst-2025::sec::line-8::b01`).
- Default: $12,500 (the federal rule, which IRC 469(i)(5) sets and California
  follows).
- Changes dollars: yes, for that filer when line 7 is over $25,000.

## 3. Line 9 when Part II does not apply

- Source: line 3 text: "Otherwise, enter -0- on line 9 and go to line 10";
  MFS who lived together: "You must enter -0- on line 9"
  (`ca-3801-inst-2025::sec::part-ii::b01`).
- Default: 0 on line 9, lines 4 to 8 blank (the federal engine leaves line 9
  blank).
- A married/RDP filing separately filer who lived with the spouse puts the
  rental in Part V, not Part IV: "must use Part V instead of Part IV"
  (`irs-8582-inst-2025::sec::part-iv-2::b01`). The California text says only
  "You must enter -0- on line 9". A reading that keeps the rental in Part IV
  moves the loss from line 2b to line 1b; lines 9 to 11 stay the same.
- Changes dollars: no.

## 4. "Form or schedule to be reported on" (Parts VI to VIII)

- Source: "enter the form or schedule and line number on which the loss will
  be reported" (`irs-8582-inst-2025::sec::part-vi::b01`). The California
  amount goes to the California Adjustment Worksheet, Schedule E Activities
  (`ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b01`).
- Default: "Sch E, line 22" for a rental, "Sch E, line 21" for a royalty, as
  federal Form 8582 writes them.
- Changes dollars: no.

## 5. The California carryover when none is stated (settled 2026-11-24)

- Source: column (c) is last year's Part VII column (c): "You find these
  amounts in Part VII, column (c), of your 2024 Form 8582"
  (`irs-8582-inst-2025::sec::part-iv-2::b02`), in California amounts
  (`ca-3801-inst-2025::sec::part-i::b01`). No text lets the federal amount
  stand in, and the PTP example has a $3,500 federal and a $5,000 California
  prior year loss for one activity
  (`ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b04`).
- Rule now: the form asks (`ca_passive.prior_year_unallowed_loss.<id>`) for
  every property that is passive for California, also when the federal
  carryover is 0 or not stated. Before, a federal 0 stood in, which missed a
  California-only carryover (a former real estate professional, or older
  depreciation that differed).
- Pattern note: Schedule D (540) still asks for its California capital loss
  carryover only when a federal carryover exists (requiredInputs.test.ts).
  The same gap may exist there; not changed in this branch.
- Changes dollars: no longer; a missing answer now waits.

## 6. Column (e) of the California Passive Activity Worksheet

- Source: "Enter any adjustment resulting from differences in federal and
  California law"; Step 1 names FTB 3885A (`ca-3801-inst-2025::sec::step-1::b01`).
- Default: the FTB 3885A difference (lines 8b + 14b − 8a − 14a). A property
  with depreciation stated as one amount (no depreciation answers) has line 18
  less the California amount stated for it, as Schedule CA line 5 takes it.
- Changes dollars: yes, when another difference exists.

## 7. Line 6 and RDPs

- Source: "Enter your modified federal adjusted gross income from federal
  Form 8582, line 6. For RDPs, enter ... your refigured federal Form 8582, line
  6" (`ca-3801-inst-2025::sec::part-ii::b02`).
- Default: line 6 is figured by the federal rule (federal/8582/magi.ts) even
  when Form 8582 does not file. The engine has no RDP return that differs from
  the federal one. The military pay subtraction is for servicemembers
  domiciled outside California: a nonresident return, a gap here.
- Changes dollars: no for the returns the engine models.

## 8. Column (c) of the Schedule E adjustment worksheet

- Source: "the amount of any overall gain from Part IV and Part V and allowed
  losses from Part VIII and Part IX" (`::step-4-figuring-the-california-adjustment::b02`).
- Default: income (column (a)) less the allowed part of the losses (columns
  (b) and (c)), across both parts when the carryover is in Part V. A
  nonpassive property keeps its California net.
- Changes dollars: no (it is the reading that makes the total equal line 10
  less line 11).

## 9. Column (d) for a royalty

- Source: "Schedule E income, line 21; Schedule E loss, line 22"
  (`::step-4-figuring-the-california-adjustment::b03`). A royalty has no line 22.
- Default: a passive royalty's loss is the part federal Form 8582 allows; any
  other royalty's line 21.
- Changes dollars: no (Schedule E line 26 counts the same amounts).

## 10. Lines 4 to 11 when line 3 is income or zero

- Source: the form's line 3: "If the result is net income or zero, see the
  instructions for line 3. If line 3 and line 1d are losses, go to line 4.
  Otherwise, enter -0- on line 9 and go to line 10." The line 3 instruction:
  "If line 3 shows income, all of your losses are allowed, including any prior
  year unallowed losses entered on line 1c or line 2c. Transfer the income and
  losses to the form or schedule on which you normally report them"
  (`ca-3801-inst-2025::sec::part-i::b01`). Neither text says to fill lines 9
  to 11 then.
- Default: the form stops after line 3; lines 4 to 11 and Part VII are blank.
  The blind fill made the same choice.
- The other reading: "Otherwise" also covers line 3 income, so line 9 = 0,
  line 10 = lines 1a + 2a and line 11 = line 10. That prints an "allowed
  loss" on line 11 smaller than the losses the line 3 rule allows.
- Changes dollars: yes on the printed lines 9 to 11; no on Schedule CA (every
  loss is allowed under both readings).

## 11. Column (b) of the Schedule E worksheet for a self-rental with income

- Source: "Enter the character of the activity for California purposes as
  passive or nonpassive" (`ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b02`);
  "For California purposes, all rental activities are passive activities"
  (`::material-participation-in-real-property-business-irc-section-469-c-7::b01`).
  A self-rental's net income is nonpassive under the federal rule
  (`irs-pub-925-2025::sec::disclosure-requirement::b05`); no California text
  speaks of it.
- Default: "Nonpassive", and no row in Parts IV and V (the olver scenario,
  property F).
- Changes dollars: no (the income passes through either way).

## 12. More activities than a part prints

- "If you need more space, attach additional sheets", for both Side 2
  worksheets (`::step-1-figuring-your-california-passive-activity-income-loss::b01`,
  `::step-4-figuring-the-california-adjustment::b02`); Parts IV to VIII follow
  federal Form 8582, whose instructions take copies of the pages
  (`irs-8582-inst-2025::sec::line-3::b01`).
- Done (`copies.ts`): each later copy prints the next rows (five in Parts IV to
  VI and VIII, six in Part VII, seven on each worksheet) on the sides that have
  one; Side 1 and every total print on the first copy and take every activity.
- Changes dollars: no.

## 13. A rental's property that was sold

- Source: decision 3801-2. A gain on Form 4797 or Schedule D-1 is a current
  year gain of the activity, column (a).
- Done: a rental sold whole with an overall gain takes a loss on one part (the
  building) beside the gain on another (the land), since no loss of it is limited
  (`usc-26-2025::sec::s469::g-1`; `federal/rentals/entireSale.ts` isSoldWhole).
- Not now, each a gap: a sale in the year an owner died, with a California loss
  carried from earlier years (`federal/rentals/lateOwner.ts`), a sale at a loss
  when a part of the rental was kept
  (Schedule D-1 would take the allowed part from Part IX), and an entire
  disposition whose losses are more than its gain. That overall loss stays off
  the form and is allowed in full
  (`irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01`),
  so the adjustment worksheet's column (c) would take the carried loss with no
  row in Parts IV and V.
- Line 6: with an open Part II, the line is the gap that Form 8582 line 6 is
  (`federal/8582/magiGap.ts`), because federal AGI holds the gain.
- A gain that Form 8824 or Form 6252 sends to Form 4797 is not in column (a): an
  installment sale names no rental. An exchange that names one is not read here.
  The losses it could free stay unallowed.
- Changes dollars: yes for the last item, Schedule CA line 5.

## 14. Schedules K-1: column (d) or column (e)

- Source: a passive owner uses "the California amount from your Schedule K-1
  (565, 568, or 100S), column (d)"
  (`ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01`).
  The K-1's own instructions send "Amounts in column (e), California source
  amounts and credits, that are from passive activities" to FTB 3801, and say
  that residents "are subject to tax on their entire taxable income shown in
  column (d)" (`ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b02`).
- Default: column (d), the federal amount with the stated column (c)
  (`californiaView.ts`). Column (e) is for a nonresident, who is a gap here.
- Changes dollars: no for a resident.

## 15. Schedules K-1: California's basis, and what still has no answer

- Source: "you must first apply the basis, at-risk, and the passive activity loss
  limitations before such losses/deductions can be deducted on your California
  return" (`ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01`), "using
  California amounts" (`ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01`).
  "California tax law conforms to federal tax law concerning basis limitations"
  (`ca-565-sched-k1-inst-2025::sec::basis-rules::b01`).
- The gap: California's basis at the start of the year is its own, and nobody is
  asked for it.
- Default, for a business the owner works in as for a passive K-1
  (`californiaView.ts`, `californiaLimits.ts`, `californiaK1s.ts`), on this form,
  Schedule CA line 5, Schedule D (540 or 540NR), Schedule D-1 and FTB 3526:
  - No California difference at all (column (c), the section 1231 amount, the capital
    gain, the carried passive loss, the basis of a sale): what the federal limits
    allowed.
  - A difference: the limits run on the California amounts with the federal basis at
    the start of the year. When California's carried passive loss is the larger one,
    its earlier losses may have used up more basis. Test that lower basis too.
    The larger carryover alone does not prove that the original losses were
    larger: the deduction may simply have cleared earlier on the federal return
    (IRC 705(a)(2), 1367(a)(2) and 469(b)). When the limits hold nothing back,
    the loss counts. When they do, or did in an earlier year, it is a gap.
    Compare the allowed amounts even if a box agrees on both K-1s: a change
    to another box can change its share of the basis.
- Without a California difference in earlier years this is exact. In real life
  California's basis is mostly the higher one (no bonus depreciation), so a loss that
  fits in the federal basis fits in California's; the other way round, a loss could
  count that California's basis does not cover.
- Gaps that stay, each names the K-1:
  - **More than one passive activity.** Column (c) and the carried loss are stated in
    one amount for the whole K-1. With 0 for both, several activities are fine.
    A total income adjustment can stand without the form when the limits cannot
    cut it. One California-only carried loss can use one Part V total when
    all current Schedule E amounts are passive income reported together and
    no rental allowance or competing loss depends on the split (FTB 3801
    lines 2a and 2c and Part VII).
    Otherwise an unknown split leaves the form's rows unknown, even
    if line 3 alone could be figured. The instructions require the amounts by
    activity (`ca-565-sched-k1-inst-2025::sec::passive-activity-loss-and-credit-rules::b01`).
    A publicly traded partnership is one pool.
  - **A California amount where the federal K-1 has nothing in boxes 1 to 3**, for an
    owner who works in the business: it can be a rental's. For an owner who does not,
    every activity is passive, and the engine takes it as the business's (Part V).
  - **A passive section 1231 loss**: Schedule D-1 takes it as this form allows it. A
    publicly traded partnership's counts when California allows the part of it that
    the federal return does.
  - **A different amount of a deduction on another form.** Schedule CA,
    Schedule D and Schedule D-1 can take an amount that clears only for
    California. Where another form still takes the federal deduction, such as
    investment interest on FTB 3526 line 1, the return stops and names the item.
    FTB 3526 lines 4b and 5 also stop when the fund's California trading
    results differ and the split between gains and expenses would change.
- Changes dollars: yes, each gap; nothing is printed.

## 16. A sale of the whole interest

- Source: an entire disposition with an overall loss is off the form with every loss
  allowed, and the gain is the activity's income of the year when it has an overall
  gain (`irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01`).
  California's gain takes "the cost or adjusted basis of the asset for California
  purposes" (`ca-540-sched-d-inst-2025::sec::line-1::b02`).
- Default: the form waits for California's basis of the sale (`k1SaleBasis.ts`) and
  judges the overall gain or loss with California's own amounts. The gain is in
  column (a) of Part IV or V and not on the Schedule E worksheet: Schedule D (540)
  has it. The question about the basis distinguishes a difference in losses
  originally counted from a difference in what is still suspended (item 15).
- An interest sold at a gain with nothing in boxes 1 to 3: the form waits for what
  the entity did (`soldActivity`) also when only California has a passive loss, a
  rental's or a K-1's (`californiaK1s.ts`).
- Changes dollars: yes, Schedule CA line 5 and Schedule D (540).

## 17. A publicly traded partnership on the adjustment worksheet

- Source: the example prints two lines "From PTP", the overall gain as nonpassive
  and the income that its section 1231 loss uses up as passive
  (`ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b05`).
- Default: the same two lines; a loss that Schedule E reports is netted in the
  passive one, so the total is what Schedule E has.
- A section 1231 loss held back by that partnership's passive limit keeps its
  character in this year's calculation. The prior-year passive loss answer
  records only the activity and amount. It cannot tell next year's return
  which part to put on Schedule D-1. Keep the partnership's own worksheet.
- Changes dollars: no for this year's two worksheet rows. A carryover can
  change the character of next year's income.

## 18. A beneficiary's rental or business income

- Source: "The rules for applying these limitations to beneficiaries haven’t yet
  been issued" (`irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01`).
- Default: as on federal Form 8582 (decision passThrough-8), it is not in Parts IV
  and V. The adjustment worksheet lists it as nonpassive with its column (c).
- Changes dollars: it frees no loss on either return.

## 19. A trading fund's investment interest on Schedule E

- Source: the worksheet lists every Schedule E activity
  (`ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b02`).
- Default: the part of Form 4952 line 8 that federal Schedule E takes for a fund
  that trades is in neither column of the worksheet, so it adds no difference.
- Changes dollars: yes when FTB 3526 allows another amount than Form 4952; no
  text in the corpus says which Schedule CA line takes that difference.

## Second opinions

- PolicyEngine-US 2.153.8 (commit b3edc04, 2026-11-23), read 2026-11-24. It
  has no passive activity loss model, federal or California: no IRC 469
  variable, no $25,000 special allowance or $150,000 phase-out parameter.
  Rental losses reach AGI limited only by the IRC 461(l) excess business loss
  rule (`limited_business_loss`). Its California code has no rental,
  depreciation or passive-loss adjustment. Nothing to compare.
- IRS Direct File: no checkout in the repo (issue #140 is undecided), and it
  covers no rental or passive activity. Not compared.
- The blind fill (14 cases) matched the engine on every dollar amount. The
  only differences were line 10 blank (engine) against 0 (blind) in 9 cases
  with no income on lines 1a or 2a.

## Confidence by field group

| Field group                                               | Confidence                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Part I lines 1a to 3                                      | published example with numbers (Pub. 925)                                            |
| Part II lines 4 to 9                                      | published example with numbers (Pub. 925); MFS line 8 own reading (item 2)           |
| Part III lines 10, 11                                     | stated rule                                                                          |
| Parts IV and V                                            | stated rule (federal Part IV/V instructions)                                         |
| Parts VI to VIII                                          | published example with numbers (Pub. 925, Terry); column text own reading (item 4)   |
| Part IX                                                   | stated rule: blank, no activity reports on two forms                                 |
| Passive Activity Worksheet                                | stated rule; column (e) own reading (item 6)                                         |
| Part IV and V with a sale's gain                          | stated rule (Schedule D-1 `b-special-rules::b07`); decision 3801-2                   |
| Schedule E adjustment worksheet                           | stated rule; columns (c), (d) own reading (items 8, 9)                               |
| Schedule C and F worksheets                               | stated rule: blank; a passive business or a farm is a gap                            |
| A K-1 in Parts IV to VIII                                 | stated rule (Step 1's note), the federal rows in California amounts (items 14 to 16) |
| A publicly traded partnership on the Schedule E worksheet | published example with numbers (item 17)                                             |
| Whole form, 540NR, passive business, farm                 | unsupported                                                                          |
| Schedule CA line 5 columns B and C                        | stated rule; who files own reading (item 1)                                          |
