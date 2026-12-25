# Pass-through K-1s

The engine reads the Schedule K-1 an individual receives from a partnership
(Form 1065), a foreign partnership (Form 8865), an S corporation (Form
1120-S) or an estate or trust (Form 1041). It never computes the entity's own return. The code is in five
layers, and each layer reads only the one before it.

1. **The document** (`facts/kinds/scheduleK1.ts`). One fact for each K-1:
   the entity (name, EIN, form), the header answers the K-1 prints, and the
   boxes as printed (box, code, amount). A box printed `STMT` has no amount.
   The section 199A statement (S corporation box 17 code V) is part of the
   fact, one entry for each trade or business (`section199A`, then
   `moreSection199A`), and so is what Schedule K-3 says for the foreign tax
   credit (`scheduleK3`). A box whose meaning only its statement gives has one
   entry for each statement line, with its `kind` (`K1_BOX_KINDS`). Nothing is
   interpreted here.
2. **The holding** (`facts/kinds/k1Holding.ts`). One fact for each entity,
   with the owner's answers that no K-1 prints: whose K-1 it is on a joint
   return, material participation, active participation and the real estate
   professional answer, all of the investment at risk, the Form 7203 answers
   (stock basis at the start, contributions, loans, debt basis), a partner's
   basis at the start, losses carried from earlier years by each limit (basis
   losses by item), an interest that ended with the gain on it and the sale
   that reports that gain, and the amounts of the California Schedule K-1. It shares
   the K-1's id: `k1.holding.<id>` goes with `k1.s_corporation.<id>`. The
   carried basis losses become items marked `fromPriorYear` (`priorYearItemsOf`
   in `items.ts`); a carried passive loss becomes one at the passive stage,
   marked `passiveCarryover` too.
3. **One vocabulary** (`itemTypes.ts`, `boxTable.ts` and the three tables
   `sCorporationBoxes.ts`, `partnershipBoxes.ts`, `trustBoxes.ts`). Each
   table turns a box and code into an item `{ entity, type, amount }`. The
   tables are the only place that knows a box number: box 1 is business
   income on an S corporation's K-1 and interest on a trust's. A box or code
   a table does not list becomes a `not_modeled` item, never nothing. For a box
   whose meaning is on its statement (box 11 codes A and ZZ, box 13 codes L and
   ZZ, box 20 codes AK and ZZ, and the S corporation's), `statementItems.ts`
   turns the entry's `kind` into the type; without a kind the K-1 waits.
   Schedule K-1 (Form 8865) has the Form 1065 K-1's boxes and codes
   (`irs-8865-inst-2025::sec::item-a2::b02`): its table
   (`foreignPartnershipBoxes.ts`) is the Form 1065 table's rows less the six
   codes the Form 8865 list leaves out or reserves (box 19 codes D, F, G; box
   20 codes W, X, AZ; decision passThrough-2), and its routes are the Form 1065
   routes. Every rule that names a partnership K-1 reads both forms
   (`isPartnershipK1Form`, `isPartnerK1` in `facts/kinds/scheduleK1.ts`); a
   rule that reads an item only the Form 1065 K-1 prints (item D, items G
   and K1, boxes 22 and 23) reads it as not printed. Its face prints no
   share of liabilities, so the Partner's Basis Worksheet asks the holding
   (`foreignLiabilitiesAtStart`, `foreignLiabilitiesAtEnd`) when it runs.
4. **The loss limits** (`limits.ts`). A K-1 with an open fact waits before the
   first one (`openFacts.ts`): a box printed `STMT` whose line reads its
   amount waits on the K-1, and an interest disposed of waits on the holding
   until it names the recorded sales (`dispositionSaleKeys`) that add up to
   its `gainOnDisposition`. Then four pure stages in the order the law
   sets: basis, at-risk, passive, excess business loss. Each takes the items
   still allowed and returns, for each K-1, the items it allows and the items
   it carries to next year, or why it waits or cannot decide. Portfolio items
   (interest, dividends, capital gains) skip the passive stage. The basis
   stage of an S corporation reads `basis.ts`, which figures every Form 7203
   line; Form 7203's rules read the same computation. A partner's basis stage
   reads `partnerBasis.ts`, the Partner's Basis Worksheet. After a sale of all of
   the interest, or of a part of the stock, the K-1 waits on its holding while the
   recorded sale's basis is not the worksheet's (`saleBasis.ts`): a Form 1099-B shows
   what the interest cost, not what is left of it. The right basis is one amount,
   with the partner's share of the debts in it when the price counts them (the owner's
   own sale) and without it for a broker's sale. The K-1 waits too while the return holds
   a broker's sale that may be the one the owner told of, or a sale of the interest that
   nobody told of. Ask first about the name, then the price and the day.
   For an owner's sale of publicly traded units, ask about remaining rows too. A broker can
   use a different name and sell the lots on different days (`brokerSales.ts`).
   `unrelatedSaleKeys` identifies other sales only while the printed details still match
   `unrelatedSaleDetails`. A correction can keep the key. Before replacing an owner's sale, reconcile
   the full proceeds. A correction of either part of a mixed sale keeps the other. The passive stage
   puts each passive activity of a partnership or an S corporation K-1 on
   Form 8582 Part IV or V with the return's rentals and allows what Part VIII
   allows: `passiveGroups.ts` finds the activities, `passiveActivity.ts` makes
   their rows, `passive.ts` allows the losses. A publicly traded partnership is
   never on the form and is limited alone (`publiclyTraded.ts`). The stages read a
   `LimitContext` besides the items: the filing status, the return's other
   business losses, Form 8582's rows for the return's rentals and the least
   that Form 8582 line 6 can be (`8582/magiFloor.ts`), all from the facts
   (`limitContextOf` in `receipts.ts`), which a form gets from
   Schedule E's `passThroughLimitContext` slot (`limitContextFrom`). Form 8582
   reads the K-1 rows from Schedule E's `passiveK1Activities` slot
   (`form8582Rows.ts`), the same rows the stage builds.
5. **Routing** (`routes.ts`, `routing.ts`, `receipts.ts`, and the forms). `ROUTES` lists,
   for each K-1 form, the item types that have a line, and each route names
   its destination (`interest_list`, `schedule_d_line_12`, ...). A form that
   adds K-1 items to its own amounts reads a receipt: `receivedAt(routed,
route)` gives the items the limits allow, or says a K-1 waits, or gives
   the gap of a K-1 the limits stopped (its portfolio income still reaches its
   lines: no limit changes it, `routing.ts`). Part II and Part III of Schedule E
   read their rows from the routed entities directly, four and two on a sheet of
   page 2; more K-1s take more sheets (`schedule-e/spec.ts`), and more than five
   passive activities more copies of Form 8582 (`8582/copies.ts`).

**A new wait needs a question.** A K-1 that waits names a fact key, and one
fact holds many answers. `engine/src/k1Questions/` says which answer is missing,
in words for the user; Cade returns the questions from both K-1 tools and from
`get-case-state`. `tests/integration/k1Questions.test.ts` puts every box and code
of the box tables on a return and answers the questions until nothing waits, so
a wait with no rule there fails.

**An answer about amounts says what it counts.** California's amount of a box, or a total
over all K-1s such as Form 592-B, is out of date once a K-1 with other such amounts comes,
is corrected or leaves the return. Its rule names them (`counted`, `k1Questions/rule.ts`),
most of them by route, and `k1Questions/outdated.ts` compares each K-1 before and after a
change: Cade takes back the answers it returns, and their questions come again. Write a
question about such a total with `ofTotal` (`k1Questions/returnRules.ts`), and it goes out of
date by itself.

**A gap of another form is found by the form.** A gap outside the K-1's own stages (a
gift on Schedule A, Form 8960's statement, FTB 3801) reaches Cade as `partsNotHandled`
(`k1Questions/partGaps.ts`) when its reason has the K-1's name or the word K-1, or when it
leaves another line blank and is on a form that an item of the K-1 reaches. The table
`k1Questions/formsOfRoute.ts` has the forms of each route: a new route does not compile
without them. `tests/integration/k1Gaps.test.ts` puts every box and code on a return and
fails when a total tax is blank with no such reason and no question.

**Routes today.**

| Form               | Item                                                                                                                                                      | Route                                                                                 | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1120-S             | box 1, boxes 2 and 3, after Form 7203                                                                                                                     | `schedule_e_part_ii`                                                                  | Schedule E line 28, the columns of a partnership's boxes 1 to 3; a carried nonpassive loss allowed now on its own "PYA" row (`schedule-e/partII.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 1120-S             | box 4 interest, box 5a ordinary dividends, box 5b qualified dividends                                                                                     | `interest_list`, `dividend_list`, `qualified_dividends`                               | Schedule B payer rows; Form 1040 lines 2b, 3b, 3a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1120-S             | box 7, box 8a net short-term and long-term gain or allowed loss; boxes 8b, 8c                                                                             | `schedule_d_line_5`, `schedule_d_line_12`; `schedule_d_line_18`, `schedule_d_line_19` | Schedule D lines 5 and 12; the 28% Rate Gain Worksheet line 4 and the Unrecaptured Section 1250 Gain Worksheet line 5 (lines 18 and 19)                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 1120-S             | box 12 charitable contributions, allowed                                                                                                                  | `schedule_a_line_11`                                                                  | Schedule A line 11 for code A (cash, 60%); any other code is unsupported there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 1120-S             | box 16 code A tax-exempt interest                                                                                                                         | `form_1040_line_2a`                                                                   | Form 1040 line 2a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1120-S             | box 16 codes B, C, D, E                                                                                                                                   | `form_7203`                                                                           | the basis computation only (Form 7203 lines 3k, 8a, 6, and Part II line 19); a gain on the repayment stops the K-1                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1120-S             | box 16 code F foreign taxes                                                                                                                               | `schedule_3_line_1`                                                                   | the item moves only the basis (Form 7203 line 46); the credit's Form 1116 sources are the rows of Schedule K-3 (`1116/k3Sources.ts`), and the line waits for the schedule                                                                                                                                                                                                                                                                                                                                                                                             |
| 1120-S             | box 17 code V statement                                                                                                                                   | `qbi`                                                                                 | one more business on Form 8995 or 8995-A (`qbi/`) for each trade on the statement, its QBI scaled to the allowed loss (a gap with several trades; with income in another of boxes 1 to 3 only when the statement's amount shows whether the loss is in it), and the statement's section 1231 line added as far as Form 4797 makes it ordinary (`qbi/form4797.ts`)                                                                                                                                                                                                     |
| 1120-S, 1065       | box 17 code AC, box 20 code AG: gross receipts for section 448(c)                                                                                         | `no_line`                                                                             | none: it informs Form 8990 only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 1120-S, 1065       | box 17 codes AJ and AW; box 6c and box 20 codes N, U, V, X, AA, AH, AJ, AL to AO, AW, AX, AY (`information_only`)                                         | `no_line`                                                                             | none: for another kind of partner, or already in another box (QUESTIONS.md item 24). Codes N and AH make the K-1 a gap when the partner's basis does not cover every loss, and code AM while a long-term gain may belong to an interest received for services                                                                                                                                                                                                                                                                                                         |
| 1120-S, 1065       | box 17 code U, box 20 code Y: net investment income statement                                                                                             | `form_8960_line_7`                                                                    | unsupported there and on line 13: AGI is complete, the net investment income tax is not figured (`8960/modifications.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1065, 1120-S       | box 13 code K excess business interest expense; box 20 codes AE and AF, box 17 codes AA and AB: excess taxable income and excess business interest income | `form_8990`                                                                           | Form 8990 Schedule A or B (`section163j.ts`), with the carried amount in column (d) from the Form 8990 answers (`businessInterestLimit.ts`, `partnershipCarryforwards`, set on the entity by `items.ts`); none is deducted this year, and an amount treated as paid (column (h)) makes the K-1's Schedule E row a gap                                                                                                                                                                                                                                                 |
| 1065               | box 1, boxes 2 and 3                                                                                                                                      | `schedule_e_part_ii`                                                                  | Schedule E line 28: (h) passive income, (g) the passive loss Form 8582 allows, (k) or (i) for a business the partner materially participated in; an entire disposition with an overall loss in (g), its carried passive loss on a "PYA" row                                                                                                                                                                                                                                                                                                                           |
| 1065               | boxes 4a, 4b, 4c guaranteed payments                                                                                                                      | `schedule_e_part_ii`                                                                  | column (k); box 4c only for the part above 4a and 4b. Rentals and guaranteed payments next to box 1 go on separate line 28 rows that follow it, described in column (a) (irs-1040se-inst-2025::sec::line-28::b01)                                                                                                                                                                                                                                                                                                                                                     |
| 1065               | box 5, box 6a, box 6b                                                                                                                                     | `interest_list`, `dividend_list`, `qualified_dividends`                               | Schedule B payer rows; Form 1040 lines 2b, 3b, 3a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1065, 1120-S       | box 7 (box 6) royalties; box 13 (box 12) code I, the deductions from them, allowed                                                                        | `schedule_e_part_i`                                                                   | one Schedule E Part I column for each K-1, code 6, after the return's own properties: lines 4 and 19 (`royalties.ts`). Forms 8960, 461, 8582 line 6 and the EIC worksheet read the columns; Form 4952 and FTB 3526 take the royalties gross on line 4a and code I on line 5                                                                                                                                                                                                                                                                                           |
| 1065               | box 8, box 9a; boxes 9b, 9c                                                                                                                               | `schedule_d_line_5`, `schedule_d_line_12`; `schedule_d_line_18`, `schedule_d_line_19` | Schedule D lines 5 and 12; the 28% Rate Gain Worksheet line 4 and the Unrecaptured Section 1250 Gain Worksheet line 5, or line 11 for a gain that is not on the partnership's own property (lines 18 and 19; `unrecaptured1250.ts`, decision schedule-d-7). Form 8960 line 5b takes out the part of boxes 8 and 9a that the holding's `businessCapitalGain` says is a business's the owner works in                                                                                                                                                                   |
| 1065, 1120-S       | box 10 (box 9) net section 1231 gain or nonpassive loss                                                                                                   | `form_4797_line_2`                                                                    | a Form 4797 line 2 row for each allowed amount (`4797/k1Section1231.ts`), so Schedule D line 11 or Schedule 1 line 4; a nonpassive business's comes out of net investment income on Form 8960 line 5b. The passive rules ask which activity it is from: the K-1's only one of boxes 1 to 3, or the one its statement names (`activityType.ts`)                                                                                                                                                                                                                        |
| 1065               | box 13 codes A to G                                                                                                                                       | `schedule_a_line_11`                                                                  | code A on line 11; the others are unsupported there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 1065, 1120-S       | box 13 (box 12) code H, or a statement line of that kind: investment interest                                                                             | `form_4952_line_1`                                                                    | Form 4952 line 1 (`4952/k1Items.ts`); its allowed part goes on Schedule A line 9, or for a fund that trades on a line 28 row of its own, column (i) (`4952/onScheduleE.ts`)                                                                                                                                                                                                                                                                                                                                                                                           |
| 1065, 1120-S       | box 20 (box 17) codes A and B                                                                                                                             | `form_4952_line_4a`, `form_4952_line_5`                                               | line 4a, only the part above the K-1's interest, dividend and royalty boxes and the gains of box 11 (`investmentIncome.ts`, decision passThrough-6); line 5, less the K-1's expenses that nobody can deduct, or a trading fund's losses when they are more (`tradingResults.ts`, decision 4952-1). They count only when Form 4952 files, so a K-1 with these codes and no interest is complete                                                                                                                                                                        |
| 1065, 1120-S       | box 11 (box 10) code C, or a statement line of that kind: section 1256 contracts                                                                          | `form_6781_line_1`                                                                    | one Form 6781 line 1 row for each K-1; never passive (decision passThrough-4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 1065, 1120-S       | a statement line of kind `trading` (box 11 ZZ, box 13 L and ZZ, box 20 AK and ZZ)                                                                         | `schedule_e_part_ii`                                                                  | a line 28 row of its own, column (k) or (i), for every owner (decision passThrough-5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 1065, 1120-S       | a statement line of kind `ordinary_portfolio`                                                                                                             | `schedule_1_line_8z`                                                                  | Schedule 1 line 8z (`schedule-1/k1Income.ts`), Form 8960 line 7 and Form 4952 line 4a; a loss has no line                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1065, 1120-S       | a statement line of kind `listed_itemized`; of kind `not_deductible`, and box 13 code AE                                                                  | `schedule_a_line_16`; `no_line`                                                       | Schedule A line 16; none: it lowers the basis only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1065, 1120-S       | box 11 (box 10) code B, a net gain from casualties and thefts                                                                                             | `form_4684_line_34`                                                                   | Form 4684 line 34 column (c), so Form 4797 line 3 (`4684/k1Conversions.ts`); a net loss makes the K-1 a gap                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1065               | box 11 code E canceled debt                                                                                                                               | `schedule_1_line_8c`                                                                  | Schedule 1 line 8c in full (`schedule-1/k1Income.ts`); a gap when the return files Form 982                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1065               | box 11 codes L and R                                                                                                                                      | `form_4797_line_10`                                                                   | one Form 4797 line 10 row for each K-1 (`4797/k1Gains.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 1065               | box 13 code M, health insurance the partnership paid                                                                                                      | `schedule_1_line_17`                                                                  | Schedule 1 line 17 through Form 7206 (`7206/plans.ts`): the owner's plan fact gives the premiums without the months of an employer's plan, and line 17 waits for it. The partnership's QBI takes the deduction off (`qbi/lines.ts`). It moves no basis (decision passThrough-7)                                                                                                                                                                                                                                                                                       |
| 1065               | box 14 code A; code C                                                                                                                                     | `schedule_se`                                                                         | Schedule SE line 2, or line 1a for a farm partnership, on the copy of the person the holding names; code C is the nonfarm optional method's gross income (`schedule-se/partnerships.ts`, QUESTIONS.md item 11 there)                                                                                                                                                                                                                                                                                                                                                  |
| 1065, 1120-S, 1041 | box 14 code B; box 17 code AN; box 14 code F                                                                                                              | `schedule_e_line_42`                                                                  | Schedule E line 42; Schedule SE reads a partnership's as its gross farm income                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 1065               | box 18 code A; codes B, C; box 19                                                                                                                         | `form_1040_line_2a`; `partner_basis`                                                  | Form 1040 line 2a; the Partner's Basis Worksheet only (box 19 code C is line 8c, Form 7217 column (e) of each distribution fact, `federal/7217`; codes other than A and C are unsupported there)                                                                                                                                                                                                                                                                                                                                                                      |
| 1065               | box 20 code Z statement                                                                                                                                   | `qbi`                                                                                 | the same rows as an S corporation's, less the partner's own deductions for the partnership: the deductible part of self-employment tax and the health insurance (`qbi/lines.ts`, `qbi/ownerDeductions.ts`)                                                                                                                                                                                                                                                                                                                                                            |
| 1065               | box 21 foreign taxes                                                                                                                                      | `schedule_3_line_1`                                                                   | as an S corporation's box 16 code F: the basis worksheet takes the item, Form 1116 the rows of Schedule K-3                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1065, 1120-S       | box 15 (box 13) general business credits (`business_credit`)                                                                                              | `form_3800`                                                                           | Form 3800 Part III, the line by the item's detail (`3800/k1Credits.ts`); codes P to U also print on Form 3468's cooperative lines (`3468/copies.ts`); code E reaches line 4k through a Form 3468 property fact that names the K-1 (`k1Key`); code AC (biodiesel) goes through Form 8864's sources to lines 1l and 1ff, with the owner's answer (`8864/form3800.ts`); a credit that needs Form 3468 with no such fact, or the entity's statement, is unsupported on its line, and a passive one needs Form 8582-CR. Codes AP to AU and ZZ stay `credit`, with no route |
| 1065, 1120-S       | box 15 (box 13) code H, the undistributed capital gains credit                                                                                            | `schedule_3_line_13a`                                                                 | Schedule 3 line 13a (`schedule-3/resolvePartTwo.ts`); an S corporation's also asks for the stock basis reduction (Form 7203 line 8c)                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 1041               | box 1 interest                                                                                                                                            | `interest_list`                                                                       | a Schedule B line 1 payer row (the trust's name); Form 1040 line 2b                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 1041               | box 2a ordinary dividends                                                                                                                                 | `dividend_list`                                                                       | a Schedule B line 5 payer row; Form 1040 line 3b                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 1041               | box 2b qualified dividends                                                                                                                                | `qualified_dividends`                                                                 | Form 1040 line 3a, so the qualified dividends worksheet                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 1041               | box 3, box 4a net short-term and long-term gain                                                                                                           | `schedule_d_line_5`, `schedule_d_line_12`                                             | Schedule D lines 5 and 12; an amount below 0 is a gap that says where a trust's loss belongs (`routing.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1041               | box 4b, box 4c                                                                                                                                            | `schedule_d_line_18`, `schedule_d_line_19`                                            | the 28% Rate Gain Worksheet line 4 and the Unrecaptured Section 1250 Gain Worksheet line 11 (lines 18 and 19)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 1041               | boxes 5 to 8 income                                                                                                                                       | `schedule_e_part_iii`                                                                 | Schedule E line 33 column (f) for box 5, (d) for boxes 6 to 8 (`schedule-e/partIII.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 1041               | box 10 estate tax                                                                                                                                         | `schedule_a_line_16`                                                                  | Schedule A line 16 (`schedule-a/trustDeductions.ts`); Schedule CA Part II line 16 column B takes it off again; Form 8960 asks for the part that belongs to line 10                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1041               | box 11 code B, an ended trust's itemized deductions                                                                                                       | `schedule_a_excess_deductions`                                                        | by the statement's kind: state income tax on Schedule A line 5a, real estate tax on 5b, personal property tax on 5c; any other kind is a gap on line 16, and with no kind the K-1 waits                                                                                                                                                                                                                                                                                                                                                                               |
| 1041               | box 11 codes C and D, an ended trust's capital loss                                                                                                       | `schedule_d_line_5_carryover`, `schedule_d_line_12_carryover`                         | Schedule D lines 5 and 12, below 0 (`schedule-d/trustLossCarryover.ts`); code D also on line 5 of the 28% Rate Gain Worksheet and line 16 of the Unrecaptured Section 1250 Gain Worksheet; California's amount on Schedule D (540) line 6 (`state/ca/k1LossCarryover.ts`)                                                                                                                                                                                                                                                                                             |
| 1041               | box 13 code A estimated tax                                                                                                                               | `form_1040_line_26`                                                                   | Form 1040 line 26, and Forms 2210 and 2210-F as a payment of January 15, 2026 (`2210/payments.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1041, 1065, 1120-S | box 13 code B, box 15 code O, box 13 code O: backup withholding                                                                                           | `form_1040_line_25c`                                                                  | Form 1040 line 25c, with a copy of the K-1 attached (`1040/requiredAttachments.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 1041               | box 14 code A tax-exempt interest                                                                                                                         | `form_1040_line_2a`                                                                   | Form 1040 line 2a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1041               | box 14 code E net investment income                                                                                                                       | `form_4952_line_4a`                                                                   | Form 4952 line 4a and FTB 3526 line 4a, only the part above boxes 1, 2a and 5, the gains, and the income of boxes 6 to 8 (`investmentIncome.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 1041               | box 14 code I statement                                                                                                                                   | `qbi`                                                                                 | its section 199A dividends on Form 8995 line 6 or 8995-A line 28; QBI from a trust's business is a gap there                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 1041               | box 14 code B foreign taxes                                                                                                                               | `schedule_3_line_1`                                                                   | one Form 1116 source, passive category (`1116/sources.ts`): the election on Schedule 3 line 1, or Form 1116 with the trustee's statement (the K-1 fact's `foreignIncome`)                                                                                                                                                                                                                                                                                                                                                                                             |
| 1041               | box 14 code H                                                                                                                                             | `form_8960_line_7`                                                                    | Form 8960 line 7; a positive amount also raises line 13, a negative one moves it by the trust's MAGI change the taxpayer states (`8960/modifications.ts`)                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1065, 1120-S       | box 17 (box 15) codes A to F (AMT items)                                                                                                                  | `form_6251`                                                                           | codes A, B and C on Form 6251 lines 2l, 2k and 2d, or A and C on line 2m for a passive activity (`6251/k1AmtItems.ts`, decision 6251-3); a gap on line 2m or 2n for an activity with a held-back loss, and on line 2t or 3 for codes D, E and F. The form does not file when the most that these items can add is no tax                                                                                                                                                                                                                                              |
| 1041               | box 12 codes A to J (AMT items), box 11 code F                                                                                                            | `form_6251`                                                                           | code A on Form 6251 line 2j; an ended trust's alternative tax NOL (box 11 code F) on line 2f; an amount in codes B to F makes Part III lines 13 to 15 a gap (the AMT worksheets are not modeled); codes G to I make line 3 a gap (the trust's statement names the line); code J informs the 2026 Form 8801 only (`6251/resolveInfo.ts`)                                                                                                                                                                                                                               |
| 1120-S, 1065       | box 17 codes E and F, box 20 codes F and G: recapture of the low-income housing credit                                                                    | `form_8611_line_8`                                                                    | one Form 8611 for each code, line 8; it asks for the building fact (`federal/8611/resolveInfo.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

A route whose destination the engine does not fill is still a route: the
line there is unsupported and names the entity, so the rest of the return
computes. A K-1 whose items all go to Schedule B, Schedule D, Form 1040 or
another form has no row on Schedule E and does not file it (`onPartII` in
`schedule-e/partII.ts`, decision schedule-e-4); it files it only while it is
unsupported or waits on an answer.

**Nothing is dropped.** A K-1 with any item that has no route is
unsupported. Its row's amount columns, the Part II or Part III totals and
Schedule E line 41 show the reason, which names the entity and each item
type. AGI then stays blank, so the return cannot look finished. The items
that do have a route still reach their lines. A test runs every row of the
three tables through the limits and routes, and fails when a row is neither
routed nor reported (`tests/unit/federal/passThrough/boxTables.test.ts`).
Oil and gas depletion information (box 20 code T, box 17 code R) has a reason
of its own (`depletion.ts`): the owner figures that deduction, so the K-1's
royalties are before it, and lines 18, 20 and 21 of their column are the gap too.

**A K-1 reported differently takes the owner's amounts.** A Form 8082
notice (`facts/kinds/inconsistentTreatment.ts`) that reports a box of a
received K-1 at another amount gives that box column (d) before the box
tables (`k1AsReported` in `items.ts`), so every item, limit, route and
credit form reads the owner's amount; the K-1 fact stays as printed for
Form 8082's column (c). An item the engine cannot apply (a change of
treatment, an item with no single K-1 box) makes the K-1 unsupported with
no item allowed, so the return never uses the printed amounts
(`federal/8082/QUESTIONS.md`). With no K-1 by the due date, the K-1 fact
holds the owner's estimates and nothing changes.

**California takes its own amounts.** The holding states what the California
Schedule K-1 (100S, 541, 565 or 568) gives, one answer for each federal item
that California can take differently; 0 is an answer, and California income
waits while one is missing (`state/ca/k1California.ts`).

| Route of the federal item                                        | Answer                                  | California line                                                                                                       |
| ---------------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `schedule_e_part_i`, `schedule_e_part_ii`, `schedule_e_part_iii` | `californiaScheduleEAdjustment`         | Schedule CA line 5, or FTB 3801 when it files; for royalties and a publicly traded partnership FTB 3526 line 4a too   |
| `interest_list`                                                  | `californiaInterestAdjustment`          | Schedule CA line 2 (`schedule-ca/k1Differences.ts`) and FTB 3526 line 4a                                              |
| `form_1040_line_2a`                                              | `californiaTaxExemptInterestAdjustment` | Schedule CA line 2 column C and FTB 3526 line 4a                                                                      |
| `dividend_list`                                                  | `californiaDividendAdjustment`          | Schedule CA line 3 and FTB 3526 line 4a                                                                               |
| `form_4797_line_2`                                               | `californiaSection1231Gain`             | Schedule D-1 line 2 (`schedule-d-1/k1Rows.ts`); an amount that is not the federal K-1's files Schedule D-1            |
| `schedule_d_line_5`, `schedule_d_line_12`                        | `californiaCapitalGain`                 | Schedule D (540 or 540NR) line 2 (`k1CapitalGain.ts`); an amount that is not the federal K-1's files Schedule D (540) |

A passive K-1 also needs California's own loss carried from last year, the fact
`ca_passive.prior_year_unallowed_loss.<the K-1's key>`. `state/ca/3801/californiaView.ts`
puts California's amounts in the K-1, and `californiaK1s.ts` runs the limits of this
folder on it again, so California allows, holds back and releases its own losses. That
goes for a business the owner works in too, on FTB 3801 and on Schedule CA line 5: column
(c) is never added to a loss that a federal limit cut. `k1Questions/` asks its rules of
that California K-1 too: it can have a loss, or net income, that the federal one has not.

An interest sold needs California's basis on the day of the sale, the fact next to the
recorded sale (`<sale key>.california_basis`): Schedule D (540 or 540NR) line 1, Schedule
CA line 7a and FTB 3526 wait for it, and the federal basis is an answer
(`state/ca/k1SaleBasis.ts`).

The tax that an entity paid to another state for the owner is on the holding too
(`otherStateTaxes`): Schedule S adds every K-1's part and the owner's own return to that
state on one copy for each state (`state/ca/schedule-s/otherStateTaxes.ts`).

The routes `schedule_1_line_8c`, `schedule_1_line_8z` and `form_6781_line_1` have
no answer yet: California takes the federal amount (`schedule-ca/QUESTIONS.md`
item 15).

## What this first step handles

- One or more S corporation K-1s with box 1 income and an owner
  who materially participated: Schedule E Part II, Schedule 1 line 5.
- The box 17 code V statement: QBI, W-2 wages, UBIA and the specified service
  answer go to Form 8995 or 8995-A. Without a statement the K-1 adds nothing
  to the deduction.
- S corporation income is not self-employment income and not earned income
  (irs-1120sk1-inst-2025::sec::general-instructions::b01): Schedule SE and the
  EIC never read it. EIC Worksheet 1 adds only passive K-1 amounts.
- Three bounds count K-1 items before evaluation: the MAGI upper bound
  (`8960/mustFile.ts`), the AGI floor for the EIC (`schedule-eic/possible.ts`),
  and through MAGI the choice of Form 8995 or 8995-A.

## What the second step handles

- A beneficiary's K-1 (Form 1041) with interest, dividends, capital gains,
  boxes 5 to 8 income and section 199A dividends, joined with the return's
  own 1099 amounts (scenario `mat`). What stays unsupported on a trust K-1:
  a loss in boxes 5 to 8, box 9, the net operating loss carryover (box 11
  code E) and the credits of box 13.
- An S corporation shareholder with fewer shares at the end of the year than
  at the start: the sale needs Form 7203 (see the third step).
- Guaranteed payments printed only as the box 4c total count in the income
  upper bound.

## What the third step handles

- An S corporation shareholder's basis limit (Form 7203, `basis.ts`): stock
  basis, then debt basis, in the form's order. Losses and deductions above the
  basis are allowed in proportion, item by item, and the rest carries to next
  year with its character (scenario `elaida`). A loss carried from an earlier
  year is column (b) and, once allowed, a "PYA" row on Schedule E, a "Yes" on
  line 27, and Form 8995 line 3 (scenario `gareth`).
- Form 7203 itself, one copy for each S corporation K-1 that files it, and
  Schedule E line 28 column (e) checked on its row.
- The at-risk stage passes a loss when the holding says all of the investment
  is at risk. The excess business loss stage allows every item: the limit
  does not change Schedule E. Form 461 (`federal/461/`) figures it from the
  return's lines, and Schedule 1 line 8p adds the excess back (scenario
  `juilin`; scenario `androl` files it with no excess). Its resolver files
  the form from the business losses added without any income
  (`excessBusinessLoss.ts`, `461/resolveInfo.ts`).
- QBI counts only the allowed loss: the statement's QBI is scaled to the part
  of the business losses the limits allow, and a net QBI loss carries forward
  on Form 8995 line 16.
- Every Form 7203 line (scenario `coiren`): one Part II column for each loan
  in the `loans` list of the Form 7203 answers (the fact
  `stock_basis.<K-1 key>`, `facts/kinds/stockBasisAnswers.ts`, set on the
  entity as `stockBasis`; `debtBasis.ts`), the restoration of a
  reduced loan basis, a loan repayment (box 16 code E) and its gain (Section
  C), the section 1.1367-1(g) election, and the owner's stated adjustments
  for lines 3j, 3l, 3m, 8b, 8c and 13 (`stockBasis.ts`). A K-1 with a credit
  waits for the line 8c answer.
- A disposal of stock (`disposal.ts`): part of it files two Forms 7203, the
  first for the shares sold to the day of the sale (their share-days of each
  item, the holding's `partialDisposal`), the second for every share to the
  year end with the first form's line 15 on line 13; all of it loses the
  losses the basis does not cover, unless the stock went to a spouse
  (`disposedToSpouse`). The gain or loss on the sale is a Form 8949 row from
  a trade fact. A box 16 amount printed "STMT", depletion, investment credit
  property, Schedule K-3 and loans on item I wait for the Form 7203 answers
  (`basisAnswers.ts`).
- Not yet: the gain of a distribution above stock basis or of a loan
  repayment (Form 8949, Form 4797), and a carried loss on Form 8995-A. Each is unsupported with a reason. With an excess business loss and two or more businesses
  with a loss on Form 461, a QBI line that adds a losing business is a gap;
  with one, the excess comes off that business's QBI loss
  (`qbi/excessBusinessLoss.ts`).

## What the fourth step handles

- A trust K-1's foreign taxes (box 14 code B) as one more Form 1116 source:
  the election to claim the credit with no Form 1116 when the return's
  foreign taxes are at most $300 ($600 joint), else Form 1116 from the
  trustee's statement of the foreign-source income (scenario `thom`). Without
  the statement Form 1116 waits on the K-1 fact.
- Schedule K-3 of a partnership or an S corporation (the K-1 fact's
  `scheduleK3`, `1116/k3Sources.ts`): each country row is a Form 1116 source, on
  a payee statement, so the election can take it; its deductions go on line 2,
  its total gross income on line 3e, and a small limited partner's part of its
  interest expense on line 4b. An attached schedule nobody has read holds the
  whole K-1, since it can change income; a foreign tax with no schedule holds
  Schedule 3 line 1 only. `otherParts` makes the K-1 unsupported; a schedule
  with nothing for the owner changes nothing.
- Form 8960 files for a K-1's passive activity income too: a trust's boxes 6
  to 8 reach line 4a through Schedule E line 41 and Schedule 1 line 5.
- Form 8960 line 4b takes a materially participating owner's Part II income
  or loss (columns (i) and (k)) back out of line 4a: it is not net investment
  income (`8960/lines.ts nonpassiveK1Adjustments`, QUESTIONS.md item 30).

## What the partnership step handles

- A partnership K-1's items have routes (the table above): business and
  rental income or loss, guaranteed payments, the portfolio boxes, gifts,
  tax-exempt interest, the basis-only items, the section 199A statement and
  foreign taxes.
- A partner's basis (`partnerBasis.ts`): the worksheet's Part I (the basis at
  the start, contributions, the change in the share of liabilities from item
  K1, the income items, cash distributions) and Part II (nondeductible
  expenses, then each loss and deduction in proportion). A loss over the basis
  carries to next year by item, as Form 7203 does; once allowed, a carried
  nonpassive loss is a "PYA" row.
- A business that trades securities or commodities for its owners' account
  (the holding's `tradesFinancialInstruments`) is never passive, whoever works
  in it (`businessIsPassive` in `k1Holding.ts`), and its income is net
  investment income.
- A passive partnership K-1 on Form 8582 (scenarios `tam`, `cadsuane`): a
  business the partner does not materially participate in is one activity, a
  rental another, each with its carried passive loss in column (c). Its passive
  income frees other K-1s' losses and the rentals' losses; each losing K-1 is
  allowed its Part VIII column (c), shared between this year's loss and the
  carried one in proportion; the rest carries. Schedule E line 28 shows the
  income in column (h) and the allowed loss in column (g). The rentals' rows
  are the same with or without a K-1 (`8582/rentalRows.ts`).
- Passive net income recharacterized as nonpassive (`recharacterization.ts`,
  QUESTIONS.md item 44): a K-1 activity with net income asks the holding's
  `netIncomeSource`; a building rented to the owner's own business, a mostly
  nondepreciable rental, a rental incidental to a development and a
  significant participation business keep their net income off Form 8582,
  in Schedule E column (k) or (i).
- A holding that ended (scenario `bayle`): an entire disposition with an
  overall loss is not on Form 8582, and every loss is allowed in column (g):
  this year's on the K-1's row, the carried one on a "PYA" row, the layout an
  S corporation's carried basis loss uses; line 27 Yes. One with an overall
  gain is a Part V
  row with the gain in column (a). The holding gives the gain; the sale itself
  is a Form 8949 row from a trade fact, and the K-1 waits until the holding
  names it.
- Readers: Form 8960 keeps passive K-1 income in net investment income and
  takes out on line 4b a materially participating partner's box 1, and the
  boxes 4a and 1 that are in the K-1's self-employment earnings (box 14 code
  A, QUESTIONS.md item 31); Form
  8995 scales the statement's QBI to the allowed loss; Form 8582 line 6 counts
  Schedule E Part II's nonpassive columns.

## What the Form 8582 step handles

- **An S corporation K-1** whose business is passive, or with a rental (boxes 2
  and 3): the rows, columns and answers of a partnership's, after Form 7203.
- **Rental real estate with active participation** (Part IV): a general partner,
  an LLC member or a shareholder is asked. A limited partner, and spouses who
  file separately and lived together, are in Part V. A carried loss is in Part
  IV only with active participation in the year it arose
  (`activelyParticipatedWhenLossArose`).
- **The special allowance next to a K-1's loss.** The passive stage cannot read
  line 6, so it reads its lower bound: the wages less every loss, deduction and
  adjustment on file (`8582/magiFloor.ts`). At or above line 5 the allowance is
  0 and the losses are limited; below it they are unsupported (QUESTIONS.md
  item 33). A return whose K-1s have no loss figures lines 6 to 9 at any income.
- **Form 8582 line 6 with a K-1** (`8582/magi.ts`): Schedule E Part II's
  nonpassive columns, a trust's column (f), and the losses a sold interest
  releases, without the gain on an interest sold at an overall gain. Forms
  8582-CR and FTB 3801 read the same amount.

- **A sale of an interest whose K-1 has nothing in boxes 1 to 3** is of an
  activity that no box names: the holding's `soldActivity` is asked while the return
  has a passive loss, the federal or California's own, or Form 8960 files (QUESTIONS.md
  item 64). A gain of a passive one is a row with the gain in column (a).
- **A part of the stock sold** is in the activity's row like the sale of all of it
  (`disposal.ts` saleGainOf), but releases nothing: a gain frees passive losses, and a
  loss that Form 8582 holds back is a gap (item 65).

- **A trust's boxes 6 to 8** are not on the form: income there frees no passive
  loss and counts on line 6 (decision passThrough-8); a loss there is a gap.

## What the publicly traded partnership step handles

- Each partnership whose K-1 has item D checked is one pool: this year's passive
  items, the gain or loss on a sale of all of an account's units and its carried
  passive losses. The rule is written once, in `publiclyTraded.ts`; `passive.ts`
  applies it. K-1s with one EIN (units in two accounts, or each spouse's) are one
  pool, whatever box 23 says of its activities, and item D on one of them marks them
  all (`withTradedMarks`). It is not on Form 8582 and no other activity's income frees
  its loss. No answer about active participation or the
  source of its net income is asked.
- Overall gain: every loss is allowed, column (g), a carried one on a "PYA" row
  with line 27 Yes; the net gain portion of the
  Schedule E income is nonpassive, column (k), and the rest column (h). Overall
  loss: allowed up to the same partnership's income, the rest carried, shared
  among its activities as Form 8582 Parts VII and VIII do. All units sold, in
  every account, at an overall loss: every loss is released.
- Readers: Form 8582 line 6 counts the net gain wherever it is reported; Form
  4952 and FTB 3526 line 4a take the column (k) part (`ptpInvestmentIncome.ts`);
  Form 8960 keeps it in net investment income. Form 8995 line 6 takes no
  qualified PTP loss while all of the loss is held back, and line 7 (Form 8995-A
  line 29) the qualified part of a carried one allowed now
  (`carriedPassiveQualifiedBusinessLoss`).
- California: the same pool in California amounts, off FTB 3801 Side 1 and on its
  Schedule E worksheet (`state/ca/3801/californiaK1s.ts`).
- Gap: a qualified PTP amount next to a loss held back in part. Another: an overall
  loss with a loss on the units of one account and units left in another, because the
  held-back part of that loss would come off Form 8949.

## What the next steps add

- **The rest of Schedule K-3** (`otherParts`), foreign capital gains first.
- The 28% rate gain and unrecaptured section 1250 gain worksheets.
- **The special allowance below line 5's limit** next to a K-1's passive loss
  (QUESTIONS.md item 33).
- **A passive section 1231 loss** (box 10 or 9) that is not a publicly traded
  partnership's (its pool allows it): Form 4797 takes it only as Form
  8582 allows it, which needs the K-1's loss on two forms (Part IX). It is a gap.
- **The other partnership items** (QUESTIONS.md item 39): the rest of box 11, box
  12 (Form 4562), box 15 codes AP to AU and ZZ, and a partial
  sale.

## What the fund step handles

- An investment fund's K-1 (scenario `ryma`): margin interest, section 1256
  gains, trading results stated apart from box 1, portfolio income and expenses
  by their statement's kind, and investment income and expenses for Form 4952.
- **A fund that trades** (the holding's `tradesFinancialInstruments`): its
  investment interest passes Form 4952's limit and then goes on Schedule E for an
  owner who does not work in the fund, not on Schedule A; Form 6251 line 2c, Form
  8960 and FTB 3526 follow it there. The fund's own losses are on Form 4952 line 5
  and its gains on line 4d (`tradingResults.ts`). Next to other interest it
  has its share of line 8 (decision 4952-2). An owner who works in it is a gap
  (`4952/QUESTIONS.md`).
- **Amounts of a business that another form reports** (`ON_ANOTHER_FORM` in
  `itemTypes.ts`: canceled debt and Form 4797 ordinary gain): the K-1 is a gap, or
  asks who worked in the business, only when Form 8582 could read them
  (`otherFormIncome.ts`); Form 8960 sorts them by participation
  (`8960/k1OtherFormIncome.ts`).

## What the at-risk step handles

- Amounts not at risk (`atRisk.ts`, scenario `ituralde`): a partnership or S
  corporation K-1 whose holding says some investment is not at risk, or that
  has a loss the at-risk limit carried from an earlier year
  (`carriedLosses.atRisk`), goes through Form 6198 (`federal/6198/`). Part I
  takes the items that reach the stage after the basis limit (box 1 on line 1,
  a capital gain or loss on line 2a, a section 1231 item on line 2b, other
  income, portfolio income included, on line 3, other deductions and losses,
  portfolio deductions and gifts included, on line 4) and the stated losses on
  lines 2a to 2c, which file the form with a box 1 profit too, and the carried
  losses, by item, on the lines of their
  kind (`carriedLosses.atRisk` has the item names of `carriedLosses.basis`). The
  owner's amounts at risk are their own fact, `at_risk.<K-1 fact key>`.
- Each item is allowed in proportion and the rest carries with its character.
  An allowed carried loss is a "PYA" row (`atRiskCarryover`), line 27 is Yes,
  and Schedule E column (f) is checked for a K-1 that files Form 6198.
- A K-1 with no loss, some investment not at risk and a distribution or a
  smaller share of recourse debt waits on its at-risk fact; amounts at risk
  that end below zero make it unsupported (recapture).
- Not yet: more than one at-risk activity on a K-1, guaranteed payments or
  investment interest expense next to amounts not at risk, a disposition of the
  interest, recapture, and a beneficiary's K-1. Each is unsupported with a
  reason (`6198/QUESTIONS.md`).

`QUESTIONS.md` lists every doubt, with its source and the default chosen.
