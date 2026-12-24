# Open questions: pass-through K-1s

Each question has its source and the default the code uses now.

1. **Trust K-1 codes the instructions do not describe.** The beneficiary's
   instructions say the codes "are identified on page 2 of Schedule K-1"
   (irs-1041k1-inst-2025::sec::part-iii-beneficiary-s-share-of-current-year::b01).
   That page names every code and its line, among them box 13 codes F, G, I,
   K, M, N, P and Q and box 14 codes A, B, E and G, which no instruction text
   describes. It was read on irs.gov on 2026-12-23 (Schedule K-1 (Form 1041)
   2025, page 2), and `trustBoxes.ts` names the rows that rest on it. The
   page is not in the corpus yet: once it is, each of those rows gets its
   block id. The same goes for item I2 of the Form 1065 K-1's page 1, the box for a
   retirement plan (`retirementPlan`), which no instruction text describes.
2. **Trust box 9 codes.** Answered by page 2 (item 1): code A is depreciation,
   B depletion, C amortization. The items still have no route.
3. **A final K-1.** "If the 'Final K-1' box ... is checked, this is the final
   return for the beneficiary" (irs-1041k1-inst-2025::sec::specific-instructions::b01);
   for a shareholder it means the stock was sold or the corporation ended,
   which needs the basis computation
   (irs-1040se-inst-2025::sec::line-28::b03). Default: a final K-1 from an S
   corporation asks the holding's `disposedOfEntirely`; a disposal of all of
   the stock goes through Form 7203 (`disposal.ts`, federal/7203/QUESTIONS.md
   item 18), and stock still held (the S election ended) is an ordinary year.
   A final partnership
   K-1 goes on when the holding records the disposition of the entire interest
   (`disposedOfEntirely`, item 32); without it, and for a partial sale (item
   J), it stops there.
4. **Losses carried from earlier years when the holding does not say.**
   Schedule E line 27 asks about them (irs-1040se-inst-2025::sec::line-27::b01).
   Default: an absent `carriedLosses` means none, the same rule as a
   rental's `priorYearUnallowedLoss`. A carried basis loss is held by item
   (last year's Form 7203 Part III column (e)). Line 27 is Yes when a routed
   K-1 has an allowed item from an earlier year, No when every Part II K-1 is
   routed with none, and the gap otherwise.
5. **QBI from the section 199A statement.** The statement "may include items
   that aren't includible"; only items allowed in figuring taxable income count
   (irs-1120sk1-inst-2025::sec::box-17-other-information::b12). Losses a limit
   suspends are not QBI, and "the allowed loss or deduction is then multiplied
   by this percentage to determine the portion of the allowed loss or
   deduction attributable to QBI" (irs-8995-inst-2025::sec::determining-your-qualified-business::b02,
   ::b03). Default: when every item is routed and the limits hold back none of
   the business losses (not portfolio, not charitable), the statement's QBI is
   used unchanged. When they hold back part, a negative statement QBI is
   scaled by the allowed business losses over this year's business losses
   (the percentage method of ::b03, reading the statement's QBI as the QBI
   part of the whole loss); a statement QBI of 0 or more with a loss held
   back is a gap. One statement holds one trade or business; more are not
   modeled. A statement with W-2 wages or UBIA but no QBI amount is a
   business row whose QBI is a gap: Form 8995-A lines 4 and 7 are 0 when the
   business's QBI is 0 (irs-8995a-inst-2025::sec::line-4-3::b01, ::line-7::b02),
   but an absent QBI is not a stated 0, so the engine does not print the row
   with 0 income.
6. **When the material participation answer is asked.** It matters only for
   trade or business items (irs-1120sk1-inst-2025::sec::passive-activity-limitations::b08).
   Default: the holding is asked for its answer only when the K-1 has an item
   that is not portfolio income; a K-1 with only interest does not ask. A
   partnership K-1 asks it for a business item (boxes 1, 10 to 13) or a
   carried passive loss, and asks the real estate professional answer for a
   rental item (boxes 2 and 3,
   irs-1065k1-inst-2025::sec::box-2-net-rental-real-estate-income-loss::b01).
7. **Schedule E columns (e) and (f) for a routed K-1.** Column (e) is checked
   for a loss, a distribution, a sale of stock or a loan repayment, with the
   basis computation attached (irs-1040se-inst-2025::sec::line-28::b03);
   column (f) for amounts not at risk in an activity with a loss
   (::special-rules-that-limit-losses::b03). Default: column (e) is checked
   when Form 7203 files for the K-1 (`needsForm7203`); column (f) is checked
   when Form 6198 files for it (`k1sOnForm6198`), else No. A "PYA" row leaves
   both blank: the K-1's own row answers them. A
   sale of stock goes through Form 7203 (federal/7203/QUESTIONS.md items 16
   to 18). A partnership's row leaves column
   (e) unchecked: the line 28 instructions ask for the basis computation from
   an S corporation's owner only (::line-28::b03). A partnership's item J
   sale answer stops the K-1 (item 3).
8. **Schedule E lines A and B with only Part II.** Line A asks about payments
   that require Forms 1099 (irs-1040se-inst-2025::sec::line-a::b01) and sits in
   Part I. Default: asked only when Part I is in use, as before.
9. **A spouse's K-1 on a separate return.** Default: off the return, and its
   key waits, as a spouse's Schedule C business and rental do; community
   property splits are not modeled.
10. **Schedule K-3.** A checked box 14 (S corporation) or box 16 (partnership)
    means international items on another schedule
    (irs-1120sk1-inst-2025::sec::box-14-international-transactions::b01).
    Default: the K-1 waits until somebody has read the schedule (item 45), its
    income too, since the schedule can hold inclusions and previously taxed
    distributions. With the box not checked nothing waits, unless the K-1 has a
    foreign tax (box 21, or an S corporation's box 16 code F): then Schedule 3
    line 1 waits, because the owner gets the schedule only by asking for it
    (irs-1065k1-inst-2025::sec::box-16-international-transactions::b01). An
    owner who wants no credit has no answer that says so.
11. **A beneficiary's basis and at-risk.** The basis limits in the corpus are
    for shareholders and partners (irs-1120sk1-inst-2025::sec::basis-limitations::b01,
    irs-1065k1-inst-2025::sec::basis-limitations). Default: the basis stage
    passes a trust K-1; the passive stage reports a loss in boxes 6 to 8,
    since the rules for beneficiaries "haven't yet been issued"
    (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01).
12. **The excess business loss cap.** It applies to an aggregate business loss
    above the threshold, figured with every business on the return (Form 461,
    irs-1120sk1-inst-2025::sec::excess-business-loss-limitations::b01). An
    excess business loss is the amount by which business deductions are more
    than business income "plus the threshold amount", $313,000 or $626,000 on
    a joint return for 2025 (irs-461-inst-2025::sec::who-must-file::b02).
    Form 461 must be attached when net business losses are more than the
    threshold, or "a loss of more than $156,500 on any one of Form 461, lines
    1 through 8" (::b01). Default since Form 461 has rules (`limits.ts`,
    `federal/461/`): the limit does not change Schedule E
    (irs-1040se-inst-2025::sec::special-rules-that-limit-losses::b06), so the
    stage allows every item in full and carries nothing. Form 461 adds the
    return's lines after all the stages, and Schedule 1 line 8p adds the
    excess back. Form 461's resolver still files the form from a bound: the
    K-1 and rental losses (line 5), the Schedule C losses (line 2) and a
    stated line 8 loss, added without income, each more than $156,500, or all
    of them more than the threshold. That bound can file the form when the
    lines net below the limits; line 16 is then 0 or more and nothing reaches
    line 8p (`federal/461/QUESTIONS.md`). A K-1 stopped at an earlier stage
    is not added; its own gap makes Form 461's line 5 a gap.
13. **Scenario `lan`: who owns which business.** The task gives the spouse the
    Schedule C and the taxpayer the S corporation. When the scenario was
    written a spouse's Schedule SE was not modeled. Default: the
    taxpayer (first on the return) has the Schedule C; the spouse owns the S
    corporation. The K-1 holding then shows a spouse's K-1 on a joint return.
14. **Scenario `lan`: the son is 18.** With self-employment, Schedule 8812 line
    18a takes EIC Worksheet B line 4b when the filer takes the EIC
    (irs-1040s8-inst-2025::sec::earned-income-chart-line-18a::b01), which the
    engine does not read yet: line 18a is unsupported for every return with a
    Schedule C and a child under 17. That gap has nothing to do with K-1s, and
    fixing it would move existing goldens. Default: the son is 18, a
    qualifying child for the EIC but not for the child tax credit. The gap
    should get its own issue.
15. **The payer name of a K-1 row on Schedule B.** "List each payer's name and
    the amount" (irs-1040sb-inst-2025::sec::line-1::b01); no block gives a
    "From K-1" wording. Default: the row is the estate's or trust's name as
    Part I prints it.
16. **Which Part III column takes boxes 6 to 8.** Box 5 is "income that isn't
    subject to the passive activity rules" (column (f)); for boxes 6 to 8 the
    rules for beneficiaries "haven't yet been issued"
    (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01;
    irs-8582cr-inst-2025::sec::material-participation::b06). Default: column
    (d), passive income, which keeps it in net investment income (Form 8960
    line 4a, no line 4b adjustment). Form 8582 takes a partnership K-1's
    passive income (items 32 to 35) but not a trust K-1's, so that income frees
    no passive loss (decision passThrough-8). Form
    8960's filing test counts the same income: every rental item, a trust's
    business income, and the business income of a K-1 whose owner did not
    materially participate (irs-8960-inst-2025::sec::passive-activity::b01).
17. **Boxes 4b and 4c and the tax.** A 28% rate gain or an unrecaptured
    section 1250 gain goes on its worksheet
    (irs-1041k1-inst-2025::sec::boxes-4b-and-4c-28-rate-gain-and::b01), and
    then Schedule D line 20 sends the return to the Schedule D Tax Worksheet.
    Default: Schedule D lines 18, 19 and 20 are unsupported and name the trust,
    but Form 1040 line 16 still uses the qualified dividends worksheet, which
    can understate the tax. A 1099-DIV with boxes 2b or 2d has the same gap
    today. Fixing it means Form 1040 line 16, which waits for a person.
18. **A beneficiary's holding.** The passive stage asks a trust nothing; the
    holding then decides only whose K-1 it is. Default: on a joint return a
    trust K-1 does not ask for its holding; on any other return it does (an
    absent holding keeps the K-1 on the return, as before).
19. **When a trust K-1 files Schedule E.** Part III takes boxes 5 to 8 only
    (irs-1040se-inst-2025::sec::part-iii::b01). Default: a trust K-1 with none
    of them files Schedule E only while it is unsupported (line 41 shows the
    gap) or waits on an answer (Schedule E holds the key Cade asks for).
20. **Section 199A dividends on any statement.** The S corporation statement
    reports them too (irs-1120sk1-inst-2025::sec::box-17-other-information::b13).
    Default: every K-1's statement adds its section 199A dividends to Form 8995
    line 6 or 8995-A line 28; qualified PTP income stays unsupported.
21. **QBI from a trust's business.** The beneficiary's QBI is apportioned from
    the trust's trades or businesses (irs-1041k1-inst-2025::sec::box-14-other-information::b04).
    Default: a trust statement with QBI is one more business row whose QBI is
    unsupported; a statement with section 199A dividends only adds no business.
22. **A K-1's foreign taxes.** A K-1 (Form 1041) is a qualified payee
    statement for the election
    (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b02);
    an S corporation's or a partnership's foreign taxes come from Schedule K-3
    (irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b02:
    "Do not use this amount to complete your Form 1116";
    irs-pub-514-2025::sec::you-must-have-paid-or-accrued-the::b02). Default: a
    trust K-1 is one passive category source in `1116/sources.ts`, and the
    election and Form 1116 read it like a 1099-DIV. Passive because the trust's
    items are interest and dividends (irs-pub-514-2025::sec::passive-category-income::b01);
    no block gives a beneficiary another category. Form 1116 needs the
    trustee's statement (the K-1 fact's `foreignIncome`: the foreign-source
    gross income, its qualified dividends, the country or "RIC", and whether
    it is dividends or interest); while it is missing, Form 1116 waits on the
    K-1 fact. One statement holds one country; foreign capital gains from a
    trust are not modeled. Part II column (l) prints "1099 taxes": the K-1
    reports the tax in U.S. dollars, a "similar statement"
    (irs-1116-inst-2025::sec::part-ii-foreign-taxes-paid-or::b04). An S
    corporation's and a partnership's are the rows of Schedule K-3
    (`1116/k3Sources.ts`; federal/1116/QUESTIONS.md item 19). A taxpayer may
    also deduct foreign taxes on Schedule A instead; no decision records that.
23. **Box 14 code H and MAGI.** A positive code H increases MAGI
    (irs-8960-inst-2025::sec::line-13-modified-adjusted-gross-income-magi::b03).
    Default: Form 8960's must-file bound adds a positive code H; lines 7 and 13
    are unsupported when code H is not 0, and line 15 waits on line 13, so line
    17 never shows a tax it did not figure.
24. **Items with no line.** Two types route to `no_line`, with an amount or
    printed "STMT". The gross receipts for section 448(c) (S corporation box 17
    code AC, partnership box 20 code AG) help figure Form 8990
    (irs-1120sk1-inst-2025::sec::box-17-other-information::b16). The other,
    `information_only`, is what an individual enters nowhere. After
    irs-1065k1-inst-2025::sec:: the text of each is:
    - box 6c, dividend equivalents "aren't reported on Form 1040"
      (box-6c-dividend-equivalents::b01);
    - code N, business interest expense, "for information only"
      (box-20-other-information::b08; item 29 has the exception);
    - code U, what is left of a section 743(b) adjustment (::b12): its effect on
      income is box 11 code F or box 13 code V, each a gap;
    - code V, for "a partner that's a tax-exempt organization" (::b13);
    - code X, payment obligations that are part of item K1 (::b14);
    - code AA, "included elsewhere in other income or deduction items" (::b20);
    - code AJ, and S corporation box 17 code AJ, the gross amounts behind the
      K-1's boxes, for Form 461 (part-xiii::b05): the engine figures Form 461
      from the return's lines (item 12) and does not check them against it;
    - code AH, noncash gifts, which are in box 13 too: it matters only when the
      basis is short, and the K-1 is then a gap (part-xiii::b04);
    - code AL, remedial items "taken into account to determine box 1"
      (part-xiii::b06). A U.S. transferor of property to the partnership also
      reports the gain of an acceleration event "on its own federal income tax
      return", which nothing here asks for;
    - code AM, section 1061 (part-xiii::b07), when the owner did not get the
      interest for services or it has no long-term gain; else a gap;
    - code AN, for the income averaging of Schedule J, an election that only
      lowers the tax (part-xiii::b07);
    - code AW, and S corporation box 17 code AW, a transaction that Form 8886
      discloses (part-xiii::b09, ::b10): no line changes, and whether the owner
      must file the form is "determined by you and the partnership";
    - codes AO, AX and AY, for a partner that is a publicly traded
      partnership, a corporation or a foreign person (part-xiii::b07, ::b10, ::b11).
      Code AR is not one of them. It gives "an IRA partner's unique EIN"
      (part-xiii::b09): the partner is the IRA and the income is not its owner's,
      so the K-1 is a gap that says to take it off the return.
25. **Splitting an allowed amount between this year's item and a carried one.**
    Form 7203 Part III prorates each line's columns (a) plus (b) together
    (irs-7203-inst-2025::sec::part-iii::b01, ::b02). The routes need the two
    apart: a carried loss allowed now has its own Schedule E row and goes on
    Form 8995 line 3. Default: one Part III row for each item, this year's and
    each carried one, prorated on its own; a line prints the sum of its rows.
    With rounding the line can differ by a dollar from prorating the line once.
26. **The qualified part of a carried loss.** Form 8995 line 3 takes "the
    qualified portion of trade or business (loss) carryforward allowed in
    calculating taxable income in the current year"
    (irs-8995-inst-2025::sec::line-3::b01), and line 1 never takes it
    (::specific-instructions::b02). Losses from before 2018 are not qualified
    (::determining-your-qualified-business::b03). Default: the holding gives
    the qualified part of the carried ordinary loss
    (`carriedQualifiedBusinessLoss`, the QBI Loss Tracking Worksheet's column
    I), and the QBI form waits on the holding while it is missing. The allowed
    loss is used oldest year first (cfr-26-2025::sec::s1.199a-3::b-1-iv-A;
    law audit 8995-F3): when part of a carried loss that is part qualified is
    allowed, the holding also gives the loss by year (`carriedLossYears`), else
    the allowed part times the qualified share is line 3 (qbi/carriedLoss.ts).
    Line 3 adds last year's Form 8995 line 16, the stated
    `qbi.prior_year_loss_carryforward` (law audit 8995-F2).
27. **A K-1 contribution other than cash to a 60% organization.** Code A goes
    on Schedule A line 11 subject to the 60% limit; codes B to G have other
    limits or lines (irs-1120sk1-inst-2025::sec::box-12-other-deductions::b06
    to ::b08). Default: only code A is added to line 11; any other allowed
    contribution makes line 11 a gap that names it. On the standard deduction
    no line takes them.
28. **Distributions and nondeductible expenses route nowhere.** Box 16 codes B,
    C and D change basis only (irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b01).
    Default: they route to `form_7203`, which no form reads as a receipt, so
    they never count as dropped. A distribution above basis stops the K-1
    (federal/7203/QUESTIONS.md).
29. **A partnership's basis.** The partner's basis has no IRS form, only the
    worksheet (irs-1065k1-inst-2025::sec::basis-limitations::b01,
    ::use-the-worksheet-for-adjusting-the-basis-of-a::b01). Default
    (`partnerBasis.ts`): the worksheet's lines in its order. The engine
    assumes no liabilities assumed either way (lines 3d and 9b, ::line-3d::b01,
    ::line-9b::b01), no gain on contributed property (line 5) and no excess
    depletion (lines 6 and 13): no fact holds them. A K-1 that gives item K1
    at one end of the year only waits on the K-1 fact; neither end means no
    share of liabilities. Business interest expense (box 20 code N, line 4n and
    line 15q) is left out while the basis covers every loss, and is a gap when
    it does not or when a Form 7217 prints line 7 (decision passThrough-3).
    Excess business interest expense (box 13 code K), a
    distribution other than cash (box 19 codes B to G), a distribution above
    basis (line 11b), nondeductible expenses above basis (line 12 column E)
    and a loss held back in the year the interest is sold are each a gap that
    names the K-1. The liabilities share counts as basis whatever kind of debt
    it is; whether it is at risk is the at-risk stage's question (item 36).
30. **A nonpassive K-1 business and net investment income.** Line 4a takes
    all of Schedule 1 line 5, and line 4b takes out "net income or loss from a
    section 162 trade or business that's not a passive activity"
    (irs-8960-inst-2025::sec::line-4a-income-from-trades-businesses::b01,
    ::b02; ::line-4b-adjustment-for-net-income-or-loss::b01). The trade or
    business must be a section 162 one and nonpassive, "with the exception of
    a trade or business of trading in financial instruments or commodities",
    whose income stays in NII; for a pass-through entity the test "is made at
    that entity's level" (::trade-or-business-activities::b01). Default: the
    K-1 items on Schedule E Part II columns (i) and (k) (nonpassive ordinary
    business income or loss, a "PYA" row included) of an owner who materially
    participated are a section 162 business that does not trade, so line 4b
    takes them out: income negative, a loss positive. The holding's
    `tradesFinancialInstruments` marks a trading entity: its business income
    stays in, and by itself files Form 8960 (item 47). The
    corpus has no rule on working capital for line 4b. Passive K-1 income (a
    trust's Part III column (d), a partnership's column (h)) stays in NII, and
    so does a partnership's rental, which is passive for every partner but a
    real estate professional (irs-1065k1-inst-2025::sec::box-2-net-rental-real-estate-income-loss::b01):
    line 4b takes only box 1.
31. **Guaranteed payments and net investment income.** Boxes 4a and 4b go in
    Schedule E column (k) (irs-1065k1-inst-2025::sec::box-4a-guaranteed-payments-for-services::b01,
    ::box-4b-guaranteed-payments-for-capital::b01), so Form 8960 line 4a takes
    them in. The Form 8960 instructions in the corpus do not name guaranteed
    payments; line 4b removes income "taken into account in determining
    self-employment income" (irs-8960-inst-2025::sec::line-4b-adjustment-for-net-income-or-loss::b01),
    which covers box 4a when the K-1 has self-employment earnings (box 14 code
    A): a partner's amounts "should include the amount of net earnings from
    self-employment reported on your Schedule K-1 (Form 1065)"
    (::special-rule-for-self-employed::b01; cfr-26-2025::sec::s1.1411-9::a).
    Default (`byEarnings` in `8960/lines.ts`): line 4b takes box 4a out then.
    The same rule takes out box 1 of a partner who does not materially
    participate (a general partner, some LLC members) when box 14 code A less
    box 4a covers all of it: the K-1 prints one amount and does not say what is
    in it. Box 4b stays in net investment income unless code A covers it too
    (decision 8960-2). A box 1 that code A covers only in part, or a loss next
    to such earnings, a box 4c total above boxes 4a and 4b, and box 4a with no
    box 14 code A above 0 make line 4b a gap that names the K-1. Each of them
    files Form 8960 above the threshold, with no other investment income too.
32. **An entire disposition: which column.** With an overall loss the
    activity is not entered on Form 8582 and every loss is allowed
    (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
    Two readings say where. The Form 8582 example puts "the net loss plus the
    prior-year unallowed loss" in Schedule E Part II column (i) (::b03); the
    Schedule E instructions put a prior-year passive loss released by a
    disposition "on a separate line in column (g)" with "PYA"
    (irs-1040se-inst-2025::sec::prior-year-unallowed-losses-from-a-passive::b01).
    Default: the Schedule E reading (scenario `bayle`): this year's passive
    loss in column (g) on the K-1's own row (the applicable column,
    irs-1040se-inst-2025::sec::line-28::b01), the carried passive loss in
    column (g) on its own "PYA" row. Schedule E's instructions govern how
    Schedule E prints; the Form 8582 example describes the worksheet; and the
    S corporation's carried basis loss already takes a PYA row, so one layout
    serves both. The totals are the same either way. Line 27 is Yes: the
    carried loss is not reported on Form 8582. The released losses stay in net
    investment income, with no Form 8960 line 4b adjustment: "the suspended
    passive losses from that activity are allowed in full as a properly
    allocable deduction" (irs-8960-inst-2025::sec::disposition-of-entire-interest::b01).
    Form 8582 line 6 still counts them (::b02 of the Form 8582 block above).
    The overall gain or loss needs the gain on the
    sale, which no K-1 prints: the holding's `gainOnDisposition`. The Form 8949
    row, a trade fact (box C or F when no 1099-B reports the sale), puts that
    gain on the return, so the K-1 waits on the holding until
    `dispositionSaleKeys` names recorded sales whose column (h) adds up to it
    (`openFacts.ts`). An interest bought at different times has a row for each
    part. A gain of 0 needs no row. An S corporation shareholder who disposed
    of all of the stock is asked the same, unless it went to a spouse. The gain
    on a sale of part of the stock (`partialDisposal`) is not asked, so nothing
    waits when its row is missing. How Cade records a sale with no 1099-B is
    open. A disposition with an overall gain is a Part V row with the gain in
    column (a) (::b02, Example 1).
33. **The special allowance next to a K-1 loss.** Form 8582 line 9 needs
    modified AGI (line 6), which the limit stage, run from the facts, does
    not have. Default: when Part IV has a loss (line 1d) and line 3 is a loss,
    the stage reads the least that line 6 can be (`8582/magiFloor.ts`: the W-2
    wages less every loss, deduction and adjustment on file, no other income).
    At $150,000 or more ($75,000 on a separate return) "there is no special
    allowance" (irs-1065k1-inst-2025::sec::passive-activity-limitations::b17),
    and the losses are limited; below, or with a fact that can take wages out
    of income by an amount it does not state (the foreign earned income
    exclusion, a territory, community property), a losing K-1 is unsupported.
    A K-1 with passive income is allowed as usual, and Form 8582 figures line
    9 for the return's own rentals at any income. Dollars: no; it is a gap.
34. **K-1 rental real estate and active participation.** A limited partner
    cannot actively participate
    (irs-1065k1-inst-2025::sec::passive-activity-limitations::b16), so the
    rental is a Part V row. Default: any other partner, and a shareholder, is
    asked (`activelyParticipated`); a yes is Part IV, a no Part V. A carried
    loss next to a yes asks whether the owner also took part in the year it
    arose (`activelyParticipatedWhenLossArose`;
    irs-8582-inst-2025::sec::part-iv-2::b01). The box 2 exception that
    skips Form 8582 (::box-2-net-rental-real-estate-income-loss::b01, item 1)
    needs active participation, so it never applies here.
35. **What one K-1 activity is.** A trade or business, rental real estate and
    another rental are separate activities
    (irs-1065k1-inst-2025::sec::passive-activity-limitations::b04). Default:
    boxes 1, 2 and 3 are one activity each, with its own Form 8582 row; a K-1
    with box 23 (box 19 of an S corporation) checked has more of one kind and
    is unsupported. The holding has one answer for participation, active
    participation and the source of net income: a source next to two activities
    with net income is a gap, and so is a gain or loss on the sale of an
    interest with two, which belongs in part to each
    (cfr-26-2025::sec::s1.469-2t::e-3-ii-A). A publicly traded partnership is figured
    apart from Form 8582 (::b10, item 58). Only box 1, 2 and 3 items and a
    section 1231 gain (item 60) can be in the activity; another passive item (a
    box 10 loss, box 11, 12 or 13) is unsupported. A carried passive loss of a business the owner now works in (a
    former passive activity) is unsupported.
36. **A basis loss and the passive limit.** The limits apply in order
    (irs-1040se-inst-2025::sec::special-rules-that-limit-losses::b02: "After
    applying the basis rules, the loss ... may be further reduced by the
    at-risk rules and passive activity loss rules"). Default: a basis loss
    carried from an earlier year and allowed now is, for a passive activity,
    this year's loss on Form 8582 (column (b)) and is reported in column (g);
    for a nonpassive one it is the "PYA" row. The at-risk stage passes when
    the holding says all of the investment is at risk, the share of
    nonrecourse debt included (::other-deductions::b04 of the partner's
    instructions lists what is not at risk); otherwise Form 6198 figures the
    allowed loss (`atRisk.ts`, `federal/6198/QUESTIONS.md`).
37. **The carried passive loss and QBI.** A passive loss allowed this year
    after being carried is a QBI loss carryforward (Form 8995 line 3,
    irs-8995-inst-2025::sec::line-3::b01), and its qualified part is not in
    any fact (`carriedQualifiedBusinessLoss` is the basis loss's). Default: a
    K-1 with a statement and an allowed carried passive loss makes its QBI a
    gap. This year's passive loss counts as QBI only as far as Form 8582
    allows it (item 5).
38. **Form 8582 line 6 and K-1 amounts.** Line 6 leaves out passive income
    and loss only. Default: it now adds Schedule E Part II columns (k) less
    (i), every K-1's nonpassive amount, and the losses an entire disposition
    releases (column (g), both rows; `releasedLosses` in `8582/magi.ts`)
    (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b02).
    A trust's Part III income counts, both columns, and the gain on an interest
    sold at an overall gain does not (item 43).
39. **K-1 items with no route.** A partnership's box 12 goes on Form 4562. Box 11
    codes D, F, I to K, M to Q and S, box 13 codes J and M to AD and the
    rest of box 20 stay unrouted: each is a named gap on Schedule E line 41, as
    the business-tax depth rule asks. An S corporation's box 11 and the
    rest of 10, 12 and 17 are the same.
40. **Line 28 rows for separately stated items.** The K-1's ordinary income or
    loss goes on one line; "each related item ... (including items of income
    or loss stated separately on Schedule K-1)" goes "on a separate line
    following" it, with a description in column (a)
    (irs-1040se-inst-2025::sec::line-28::b01). Default: a partnership K-1's
    first line takes the first kind it has of box 1, box 2, box 3 and boxes 4a
    to 4c; each other kind is a line of its own named "<entity>, rental real
    estate", "<entity>, other rental" or "<entity>, guaranteed payments". A
    statement's trading or business amount and a trading fund's investment
    interest are "<entity>, trading gain or loss", "<entity>, other business
    items" and "<entity>, investment interest". The PYA row comes last. Columns (e) and (f) are on the first line only. A
    sheet of page 2 prints four lines; more go on "a continuation sheet using
    the same format" with the totals on the first
    (irs-1040se-inst-2025::sec::parts-ii-and-iii::b01), so a K-1's lines can
    run from one sheet to the next. The wording of the description is ours:
    the block gives only "depletion" as an example. Form 8582's second column
    names the row of the K-1's passive activity, "Sch E, line 28A"
    (irs-8582-inst-2025::sec::part-vi::b01); each sheet has a row A, so a row
    on a later one adds its number ("Sch E, line 28A, sheet 2"), our wording.
    A K-1 with nothing for Schedule E has no line (decision schedule-e-4).
41. **Passive K-1s Form 8582 cannot take.** Part I combines every passive
    activity (irs-8582-inst-2025::sec::specific-instructions::b01). A
    beneficiary's loss in boxes 6 to 8 (income there is off the form, decision
    passThrough-8), and a partnership or S corporation K-1 the limits stop, or that waits, with a
    possibly passive item have no row. Default (`form8582Rows.ts`): such
    a K-1 makes every Form 8582 line past the header a gap that names it, and
    a losing partnership activity next to it unsupported; while its answer is
    missing, Part V and those activities wait on it. With a passive loss or a
    carried passive loss it files Form 8582 by itself. A return with none of
    them is unchanged.
42. **A decrease in liabilities with no loss.** A smaller share of liabilities
    at the end (item K1) is the worksheet's line 9a and can make a line 11b
    gain (irs-1065k1-inst-2025::sec::line-9a::b01, ::line-11b::b01). Default:
    the worksheet runs whenever item K1 shows a decrease at both ends, so a
    gain above basis is the named gap of item 29; a K-1 with neither end, or
    one end only, and no loss or distribution, passes without it.
43. **Form 8582 line 6 for a return with a K-1 (done 2026-12-23).** Line 6 is
    modified AGI: AGI figured without the listed items
    (irs-8582-inst-2025::sec::line-6::b01; irs-pub-925-2025::sec::rental-activities::b09,
    ::b10). `magi.ts` builds it from AGI's parts, with each K-1 amount that is
    not passive income on Form 8582: a trust's income (Part III line 37) counts; a sold
    K-1's nonpassive amounts count once; the gain on a K-1 interest sold at an
    overall gain is passive income on Form 8582, so line 6 takes Form 1040 line
    7a without it, figured again from Schedule D line 16. Own reading: Form
    4952 and the other lines that read line 7a keep the gain.
44. **Passive net income recharacterized as nonpassive (2026-12-02, law audit
    8582-F1).** "Certain income from passive activities must be
    recharacterized and excluded from passive activity income ... (either
    directly or through a partnership or an S corporation)"
    (irs-8582-inst-2025::sec::recharacterization-of-passive-income::b01); "If
    the result is net income, don't enter any of the income or losses from the
    activity or property on Form 8582" (irs-pub-925-2025::sec::disclosure-requirement::b05).
    Done (`recharacterization.ts`): a partnership or S corporation K-1 whose
    passive activity has net income after its carried passive loss asks the holding's
    `netIncomeSource`. A rental rented to the owner's own business, a rental
    of mostly nondepreciable property or one incidental to a development, and
    a significant participation business make the net income nonpassive: off
    Form 8582 Part V, Schedule E column (k) or (i). Gaps, each with its
    reason: an equity-financed lending activity (the nonpassive part is the
    lesser of the net income and the equity-financed interest income,
    irs-pub-925-2025::sec::totals-1-000::b01, which the K-1 does not show); a
    carried passive loss or a sale of the interest next to such income (the
    income up to the carried loss stays passive, so one K-1's income would
    split between columns (h) and (k)); an answer that does not fit the
    activity's kind. Own reading, not modeled: Worksheets A and B combine
    every significant participation activity (::totals::b01), and "The total
    amount that you treat as nonpassive income under the rules ... for
    significant participation passive activities, rental of nondepreciable
    property, and equity-financed lending activities can't exceed the
    greatest amount" under any one rule (::disclosure-requirement::b06). The
    engine decides each K-1 alone, so with a second significant participation
    activity that has a loss, or two K-1s under two of those rules, it treats
    more income as nonpassive than the worksheets: fewer passive losses are
    freed. Licensing of intangible property applies to royalties, which a
    partnership K-1 does not route (box 7). Dollars: yes, in those rare cases.
45. **Schedule K-3: what the fact holds.** Neither Schedule K-3 nor its partner
    instructions are in the corpus; the Form 1116 instructions describe the
    parts they read (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b01
    to ::b12). The line numbers of interest and dividends (Part II Section 1
    lines 6 to 8) and the list of parts were read on irs.gov on 2026-12-23
    from Schedule K-3 (Form 1065) 2025 and its partner instructions. Default
    (`K1ScheduleK3` in `facts/kinds/scheduleK1.ts`): one row for each country
    with its income and its tax, because the schedule prints the tax by country
    and not by kind of income; the deductions once for the schedule, because it
    does not print them by country. Base erosion (section 59A), section 250,
    section 960 and the foreign partner parts are for corporations and foreign
    partners, so an amount there is not one of `otherParts`. Section 1 line 24
    column (g) is `totalGrossIncome`. The engine cannot check that a row is
    passive income: columns (b), (d) and (e) are, only for a limited partner
    with less than 10% who does not hold the interest in the ordinary course of
    an active business (26 CFR 1.904-4(n)(1)(ii)), and never for an S
    corporation's shareholder, so what the rows hold is the reader's answer. To
    do: add the two documents to the corpus and cite them; `otherParts` is one
    answer, so a foreign capital gain, which changes only the credit, also holds
    the K-1's income.
46. **A carried passive loss with two activities on one K-1.** The business
    (box 1), the rental real estate (box 2) and the other rental (box 3) are
    separate passive activities (item 35), and `carriedLosses.passive` is one
    amount. Default: the owner splits it by item in
    `carriedLosses.passiveByItem`, with the names of the carried basis losses;
    the parts add up to `passive`, which stays the total that every bound reads.
    A K-1 with one passive activity needs no split; one with no amount in boxes
    1 to 3 this year does, since nothing shows whose loss it is.
47. **A fund that trades for its own account.** Its business is not passive for
    any partner or shareholder: "treat such amounts as nonpassive"
    (irs-1065k1-inst-2025::sec::passive-activity-limitations::b18, item 3;
    irs-1120sk1-inst-2025::sec::passive-activity-limitations::b03, item 4;
    cfr-26-2025::sec::s1.469-1t::e-6-i), and it is net investment income for
    every one (usc-26-2025::sec::s1411::c-2, (B)). No K-1 box says that an
    entity is one: the holding's `tradesFinancialInstruments` does, from the
    statement or the fund's letter. Default: absent means no. A carried passive
    loss of such a K-1 contradicts the answer and stays a gap (item 35).
48. **A box printed "STMT".** The entity enters it "for those informational
    items that can't be reported as a single dollar amount"
    (irs-1065k1-inst-2025::sec::part-iii::b04), and the K-1 fact has no amount
    for it. Default (`openFacts.ts`): the K-1 waits on its own key when the
    item's line reads an amount, and none of its other items reach their lines
    until the owner gives the statement's total. It does not wait for a
    section 199A statement (its own fields), an item with no line, a box 16
    amount of an S corporation that moves only basis (asked through the Form
    7203 answers), a general business credit or a section 163(j) amount (each
    form's own gap), or a net investment income statement. An item with no
    route stays a gap.
49. **Box 14 code E of a trust K-1.** Page 2 of the K-1 (item 1) sends "Net
    investment income" to "Form 4952, line 4a", and Form 4952 says "Also
    include net investment income from an estate or a trust"
    (irs-4952-form-2025::sec::part-ii-net-investment-income::b01). No text
    says what the trustee puts in code E, or whether it repeats the interest,
    dividends and other portfolio income of boxes 1, 2a and 5, which reach
    line 4a on their own ("Include investment income reported to you on
    Schedule K-1", same block). Default: code E is read as the total, so only
    the part above those boxes is added, and a smaller code E takes nothing
    off. A trustee may also put the trust's gains in code E, or its income from
    boxes 6 to 8, and line 4a takes neither ("Don't include on line 4a any net
    gain", ::b02): each of them above 0 comes off code E too (decision
    passThrough-6). A trustee who prints only the income that is in no other box
    makes line 4a too low by that income; the investment interest left over
    carries to 2026. FTB 3526 line 4a follows the same rule with the federal amount:
    the instructions for Schedule K-1 (541) name no line for it.
50. **"ES payment claimed" (box 13 code A).** Schedule E's instructions: "enter
    'ES payment claimed' and the amount on the dotted line next to line 37"
    (irs-1040se-inst-2025::sec::part-iii::b02). Not now: the PDF has no field
    there, so the words do not print, and a K-1 with no Part III income files
    no Schedule E. Form 1040 line 26 has the amount. No dollars; the taxpayer
    can write the words on a paper return.
51. **Excess deductions that are not taxes (box 11 code B).** Interest belongs
    on Schedule A lines 8 and 9, and each deduction "remains subject to any
    additional applicable limitation" (cfr-26-2025::sec::s1.642(h)-2::b-1).
    Default: a gap on Schedule A lines 16 and 17, because the K-1 states
    neither the mortgage behind the interest nor what the debt was for. An
    expense that line 16 lists needs its type next to the line too. The
    instructions also send a beneficiary to the state for miscellaneous
    itemized deductions, which are not in code B
    (irs-1041k1-inst-2025::sec::box-11-code-b-excess-deductions-on::b01); the
    taxpayer states California's with the other Part II amounts.
52. **A statement kind with no line.** The kind of a box 11 code A or ZZ, box
    13 code L or ZZ, or box 20 code AK or ZZ amount decides its line
    (`statementItems.ts`; the S corporation's codes the same way). Default: a
    gap that names the item for a kind that no text gives a line for that box:
    "other", a rental amount or a tax, an income kind in a deduction box
    (except the entity's own trading or business expense) and the reverse, and
    a loss of ordinary portfolio income, because Schedule 1 line 8z takes only
    "taxable income" (irs-1040-inst-2025::sec::line-8z::b01).
53. **Canceled debt from a K-1 (box 11 code E).** "Generally, this
    cancellation of debt (COD) amount is included in your gross income
    (Schedule 1 (Form 1040), line 8c)"
    (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02), and the
    exclusions of section 108 are "applied at the partner level"
    (usc-26-2025::sec::s108::d-6). Default: the whole amount is on line 8c. A
    return that files Form 982 has a gap there, because the engine does not
    know whether its exclusion covers the partnership's debt too. A partner
    without Form 982 is not asked about insolvency: with an exclusion the tax
    would be lower, never higher.
54. **Involuntary conversions (box 11 code B, S corporation box 10 code B).**
    "The partnership will give you a statement that shows the amounts to be
    reported in columns (b)(i), (b)(ii), and (c) of Form 4684 ... line 34"
    (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01;
    irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b01). The K-1 fact has
    one signed amount. Default: a net gain goes in column (c); a net loss is a
    gap, because its column depends on what the property was. The S
    corporation's text calls the amount "your net loss", but the box is "Other
    income (loss)", so a positive amount is read as a gain, as in every box of
    the K-1.
55. **The passive rules for an amount on another form.** A canceled debt or a
    Form 4797 ordinary gain of a passive business is passive activity income
    (irs-8582-inst-2025::sec::passive-activity-income::b01, ::b04). Default: it
    is on its own form in full; when the return has, or may have, a passive
    loss that it could free, or the amount is a loss, the K-1 is a gap
    (`otherFormIncome.ts`). An owner whose participation is not known is asked
    only then. A publicly traded partnership's amount meets only its own losses
    (item 58), and its part of the net gain is not on Form 4952 line 4a: line
    4a is then lower, never higher.
56. **Net investment income of those amounts.** Form 8960 line 4a takes
    Schedule 1 line 5 and line 5a takes Form 4797's gain; Schedule 1 lines 8c
    and 8z are on neither. Default (`8960/k1OtherFormIncome.ts`): portfolio
    income on line 8z and a passive or trading business's canceled debt are on
    line 7; a working owner's Form 4797 or Form 4684 gain comes out on line 5b;
    next to a rental, whose share of the amount the K-1 does not state, a gap.
57. **QBI of a fund that trades.** The statement's QBI (box 20 code Z) is used
    as given (item 5); the owner's investment interest on Schedule E does not
    lower it, because no text here says whether the fund already took it off.
    "Trading or dealing in securities, partnership interests, commodities" is a
    specified service business
    (irs-8995-inst-2025::sec::determining-your-qualified-trades-or::b04), so the
    amount counts only up to the income threshold and in part above it. Dollars:
    at most a deduction too large by 20% of that interest.
58. **A publicly traded partnership (PTP).** Its items are limited alone
    (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10 to ::b14).
    Own readings:
    - The net gain portion is "nonpassive income" on "the form or schedule you
      normally use" (::b11), and the text does not say which form's income it
      comes from when Schedule E and Schedule D both have some. Default: from
      Schedule E first, up to its income. Dollars: none in AGI or in Form 8582
      line 6; Form 4952 line 4a or line 4d can differ. A section 1231 gain (box 10)
      frees the partnership's own losses the same way, and none of the net gain is
      taken from it: line 4a is then lower, never higher. A section 1231 loss is in
      the pool too; what is held back of it carries with its activity's loss, and
      the holding has no place for its kind next year (`passiveByItem`).
    - "To the left of the entry space, enter 'From PTP'" (::b11): Schedule E has
      no field for it, so nothing prints. Dollars: no.
    - No worksheet prints the loss carried to next year: Form 8582 is not filed
      for a PTP, and "To allocate and keep a record of the unallowed losses, use
      Form 8582, Parts VII, VIII, and IX" (::b13) is for the owner's records.
      The passive stage has the amount. To do: show it to the owner.
    - The owner is asked whether they materially participated, as for any
      partnership: a holder of units does not, but no box says so.
    - Box 20 code A next to a net gain: no text says whether the stated
      investment income holds the net gain too. Default: it does (decision
      passThrough-6), so Form 4952 line 4a adds only the part of code A above
      the boxes and the net gain. The deduction can be too low, never too high.
59. **K-1 royalties.** "Use a separate column (A, B, or C) for each royalty
    property" (irs-1040se-inst-2025::sec::line-4::b01), and a K-1 prints one
    total. Default: one column for each K-1. A carried basis loss of code I has
    no line of its own on the holding (`otherDeductions` holds it), so next
    year it is a gap, not a line 19 amount. Code T or code R missing on the K-1
    of an entity with oil and gas income: nothing is asked, because code T is
    where the K-1 gives it
    (irs-1065k1-inst-2025::sec::box-20-other-information::b12).
    Leaving out a deduction nobody reported makes income higher, not lower.
60. **Which activity a section 1231 amount is from.** "If the partnership had net
    section 1231 gain (loss) from more than one activity, it'll attach a
    statement" (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01);
    with one activity the K-1 says nothing more. Default: the K-1's only one of
    boxes 1, 2 and 3 (`activityType.ts`). With two of them the K-1 fact is asked
    for the box's `kind`. With none it is asked only of an owner whose business
    is not passive (they work in it, or it trades for its owners' account) or who
    is a real estate professional: for any other the amount is passive either way. A section 1231 loss carried from an earlier year has no kind on
    the holding, so where the kind decides it is a gap.
61. **Item K1 after a sale.** "If you terminated your interest in the partnership
    during the tax year, item K1 should show the share that existed immediately
    before the total disposition" (irs-1065k1-inst-2025::sec::item-k1::b01), and many
    K-1s print 0. Default (`partnerBasis.ts` shareAtTheEnd): a printed 0 next to a
    sale is read as the share after it, so the share of January 1 went with the
    interest. If the partnership paid its debts off before the sale, the owner's price
    and basis have no debts in them (item 62): the gain is the same.
62. **The price of a sale and the debts.** The owner's own sale counts the share of the
    debts in the price (the question asks for it so), a Form 1099-B's price is money.
    The basis follows the price (`saleBasis.ts`). When only the owner's basis leaves
    them out, the price is asked about, and an answer that it has none takes the sale as
    it is (`priceLeavesOutDebts`): "in both or in neither" gives the same gain
    (usc-26-2025::sec::s752::d). California's basis is asked for with the debts or
    without them, as the price is. A part sold through a broker and a part without one,
    next to debts, is a gap: nothing says how much of them goes with each. A broker's sale with debts above
    the basis needs an amount realized above the form's proceeds: a gap.
63. **A loss on the units of one account** of a publicly traded partnership, units left
    in another, overall loss: the allowed part goes on Form 8949 with "PAL" in column
    (a) (irs-8582-inst-2025::sec::how-to-report-allowed-losses::b05). Not modeled: a gap.
    Form 1040 line 7a still shows the whole loss while AGI is blank.
64. **A sale of an interest with nothing in boxes 1 to 3** is asked about (`soldActivity`)
    while the answer changes a line: the return has, or may have, a loss on Form 8582, or
    California alone has one (FTB 3801), or Form 8960 files. The gain of a business that
    the owner works in is out of net investment income (usc-26-2025::sec::s1411::c-4), so
    after "a business" the participation question follows, and then line 5c's. A publicly
    traded partnership with nothing in these boxes is not asked: it is taken as an
    investment.
65. **A loss on a part of the stock** of an S corporation that the owner does not work in
    is in the activity's net loss
    (irs-8582-inst-2025::sec::disposition-of-less-than-an-entire-interest::b01). With
    enough passive income it counts in full. Else a part is held back and would come off
    Form 8949, as in item 63: a gap. Schedule D still shows the whole loss while AGI is
    blank. FTB 3801 decides the same with California's amounts (`3801/formScope.ts`).
