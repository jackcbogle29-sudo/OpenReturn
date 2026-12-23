# ryma — a trading fund's Schedule K-1 (synthetic)

Ryma Galfrey is single and lives in Lubbock, Texas. Every name and amount here is made up. There is no outside source and no answer key (`verification: "unverified"`). The main lines are worked by hand below, from the instructions, before they were compared with the engine; the other values in `expected.ts` and the golden PDFs are locked engine output. The return is federal only: Texas has no income tax.

She earns $450,000 as a surgeon and is a limited partner in the Tule Canyon Trend Fund LP. The fund trades commodities for its partners' account, and she does no work in it. That one fact decides three things:

- the fund's business loss (box 1) is not passive (irs-1065k1-inst-2025::sec::passive-activity-limitations::b03, item 5), so it counts in full;
- its investment interest (box 13 code H) goes through Form 4952 to Schedule E, not Schedule A (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01), so she deducts it with the standard deduction; the fund's trading loss (box 1) comes off that form's investment income first (usc-26-2025::sec::s163::d-5);
- its income and expenses are net investment income (usc-26-2025::sec::s1411::c-2).

Forms that file: Form 1040, Schedules B, D, E, 1 and 2, Forms 4952, 6781, 8959 and 8960.

Documents (made by `generate-docs.ts`): `docs/01-w2-yellow-house-surgical.pdf` and `docs/02-schedule-k1-tule-canyon-trend-fund.pdf`.

## The K-1

| Box            | Amount       | Where it goes                                                                          |
| -------------- | ------------ | -------------------------------------------------------------------------------------- |
| 1              | (4,000)      | Schedule E line 28, column (i); Form 4952 line 5, because she does no work in the fund |
| 5              | 6,000        | Form 1040 line 2b                                                                      |
| 6a, 6b         | 3,000; 2,000 | Form 1040 lines 3b and 3a                                                              |
| 8              | (1,500)      | Schedule D line 5                                                                      |
| 9a             | 5,000        | Schedule D line 12                                                                     |
| 11 code C      | 10,000       | Form 6781 line 1                                                                       |
| 13 code H      | 2,500        | Form 4952 line 1                                                                       |
| 13 code AE     | 1,200        | nothing: a deduction "formerly deductible by individuals" that lowers only her basis   |
| 20 code A      | 9,000        | Form 4952 line 4a: all of it is boxes 5 and 6a, already there                          |
| 20 code B      | 1,200        | Form 4952 line 5: all of it is box 13 code AE, so it adds nothing                      |
| 20 codes V, AA | STMT         | no entry on her return                                                                 |

## Hand check

| Line                                         | Rule                                                                                                                                                   | Value                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| Form 6781 lines 1 to 7                       | box 11 code C; a net gain skips line 6                                                                                                                 | 10,000                |
| Form 6781 lines 8, 9                         | 40% × 10,000; 60% × 10,000                                                                                                                             | 4,000; 6,000          |
| Schedule D line 7                            | 4,000 − 1,500                                                                                                                                          | 2,500                 |
| Schedule D line 15                           | 6,000 + 5,000                                                                                                                                          | 11,000                |
| Schedule D line 16                           | 2,500 + 11,000                                                                                                                                         | 13,500                |
| Form 4952 lines 1, 3                         | box 13 code H                                                                                                                                          | 2,500                 |
| Form 4952 line 4a                            | 6,000 + 3,000; code A adds 9,000 − 9,000                                                                                                               | 9,000                 |
| Form 4952 line 4c                            | 9,000 − 2,000 of qualified dividends                                                                                                                   | 7,000                 |
| Form 4952 lines 4d, 4e, 4f                   | the net gain; the net capital gain; the rest                                                                                                           | 13,500; 11,000; 2,500 |
| Form 4952 line 4h                            | 7,000 + 2,500 + 0 elected                                                                                                                              | 9,500                 |
| Form 4952 lines 5, 6                         | the larger of 1,200 − 1,200 and the fund's trading loss in box 1, 4,000 (decision 4952-1); 9,500 − 4,000                                               | 4,000; 5,500          |
| Form 4952 lines 7, 8                         | 2,500 is less than 5,500                                                                                                                               | 0; 2,500              |
| Schedule E line 28, rows A and B, column (i) | box 1; Form 4952 line 8                                                                                                                                | 4,000; 2,500          |
| Schedule E lines 32, 41                      | 0 − 6,500                                                                                                                                              | (6,500)               |
| Form 1040 line 9 (and 11)                    | 450,000 + 6,000 + 3,000 + 13,500 − 6,500                                                                                                               | 466,000               |
| Form 1040 line 15                            | 466,000 − 15,750                                                                                                                                       | 450,250               |
| Form 1040 line 16                            | Qualified Dividends and Capital Gain Tax Worksheet: 13,000 (2,000 + 11,000) × 15% = 1,950, and the tax on 437,250, 57,231 + 35% × 186,725 = 122,584.75 | 124,535               |
| Form 8959 line 7                             | 0.9% × (450,000 − 200,000)                                                                                                                             | 2,250                 |
| Form 8959 line 24                            | 8,775 withheld − 1.45% × 450,000                                                                                                                       | 2,250                 |
| Form 8960 line 8                             | 6,000 + 3,000 − 6,500 + 13,500                                                                                                                         | 16,000                |
| Form 8960 line 17                            | 3.8% × 16,000 (the MAGI over $200,000 is more)                                                                                                         | 608                   |
| Form 1040 line 24                            | 124,535 + 2,250 + 608                                                                                                                                  | 127,393               |
| Form 1040 line 34                            | 126,000 + 2,250 − 127,393                                                                                                                              | 857                   |

Her basis in the fund (the Partner's Basis Worksheet, not a form that files) covers every loss: she starts the year with $120,000 at risk.

## What this scenario does not show

Unit tests cover the variations: a fund that only invests (the interest then goes on Schedule A line 9), interest above the net investment income, and a carryover from last year (`tests/unit/federal/4952/k1Interest.test.ts`); a K-1 next to the filer's own contracts on Form 6781 (`tests/unit/federal/6781/k1Rows.test.ts`); and the boxes whose statement says what an amount is (`tests/unit/federal/passThrough/statementItems.test.ts`).
