# melindhra — seven partnerships and a trust's last year (synthetic)

Melindhra and Corin Vasquelle file a joint return and live in Austin, Texas. Every name and amount here is made up. There is no outside source and no answer key (`verification: "unverified"`). The main lines are worked by hand below, from the instructions, before they were compared with the engine; the other values in `expected.ts` and the golden PDFs are locked engine output. The return is federal only: Texas has no income tax.

They earn $320,000 and $180,000, take the standard deduction, and get eight Schedules K-1:

- **five limited partnerships** in which they only put money. Four have passive income, $10,000 in all; the apartment fund has a passive loss of $20,000, so half of it waits for 2026. No limited partner has the $25,000 allowance (irs-1065k1-inst-2025::sec::passive-activity-limitations::b16).
- **two publicly traded partnerships**, each its own pool (irs-1065k1-inst-2025::sec::passive-activity-limitations::b11). The loss of one does not touch the income of the other, or of the five: it waits. The income of the other is nonpassive.
- **a family trust that ended in 2025**. It passes on what its own last return could not use: $4,000 of fees over its income, and its capital losses.

One of the funds lends in Canada and paid Canadian tax. The amounts for Form 1116 come from its Schedule K-3, not from box 21 of the K-1 (irs-1065k1-inst-2025::sec::box-21-foreign-taxes-paid-or::b01). The other six Schedules K-3 show no foreign income. They matter for one number: Form 1116 line 3e needs gross income, and a K-1 states net amounts. The engine leaves Form 1116 blank, with the reason, when a partnership on Schedule E sends no Schedule K-3.

Forms that file: Form 1040, Schedules B, D, E, 1, 2 and 3, Forms 1116, 8582, 8959, 8960 and 8995-A.

Documents (made by `generate-docs.ts`): two W-2s (`docs/01` and `02`), seven Schedules K-1 (Form 1065), each with its Schedule K-3 behind it (`03` to `09`), and the trust's Schedule K-1 (Form 1041) (`10`).

## The K-1s

| Entity | Whose | Items | Schedule K-3 gross income |
| --- | --- | --- | --- |
| San Marcos Credit Fund | Melindhra | box 1, 1,000; box 5, 10,000; box 21, 800 | 40,000; Canada: interest 8,000, tax 800 |
| Blanco River Property Fund | Melindhra | box 2, 2,000; boxes 6a and 6b, 5,000 and 4,000 | 17,000 |
| Comal Growth Fund II | Corin | box 1, 3,000; box 8, 3,000 | 12,000 |
| Llano Warehouse Fund | Corin | box 2, 4,000; box 9a, 20,000 | 35,000 |
| Guadalupe Apartment Fund | Melindhra | box 2, (20,000) | 25,000 |
| Permian Crest Midstream (traded) | Melindhra | box 1, (12,000); codes 20V, 20AA; 20Z: PTP income (12,000) | 60,000 |
| Gulf Lantern Terminals (traded) | Corin | box 1, 5,000; codes 20V, 20AA; 20Z: PTP income 5,000 | 20,000 |
| Aurelle Vasquelle Family Trust | Melindhra | 11A 4,000; 11C 2,000; 11D 9,000; 13A 5,000; 13B 120; 14A 700 | none: a trust sends no such schedule |

Every loss is within the owner's basis and amount at risk, so only the passive limit holds one back.

## Hand check

| Line | Rule | Value |
| --- | --- | --- |
| Form 1040 lines 2a, 2b | box 14 code A; box 5 | 700; 10,000 |
| Schedule D line 5 (and 7) | 3,000 − 2,000 of the trust's short-term loss | 1,000 |
| Schedule D line 12 (and 15) | 20,000 − 9,000 of its long-term loss | 11,000 |
| Schedule D line 16 | 1,000 + 11,000 | 12,000 |
| Form 8582 lines 2a, 2b, 3 | the five funds, all in Part V | 10,000; 20,000; (10,000) |
| Form 8582 line 11 | the passive income; lines 4 to 9 are only for active rentals | 10,000 |
| Form 8582 Part VII column (c) | 20,000 − 10,000, carried to 2026 | 10,000 |
| Schedule E line 28, first page 2 | the four incomes, column (h) | 1,000; 2,000; 3,000; 4,000 |
| Schedule E line 28, second page 2 | the apartments (g); Permian Crest, nothing; Gulf Lantern (k) | 10,000; blank; 5,000 |
| Schedule E lines 29a (h), 29a (k), 29b (g) | the totals of both pages, on the first | 10,000; 5,000; 10,000 |
| Schedule E lines 32, 41 | 15,000 − 10,000 | 5,000 |
| Form 1040 line 9 | 500,000 + 10,000 + 5,000 + 12,000 + 5,000 | 532,000 |
| Schedule 1 line 24k | box 11 code A | 4,000 |
| Form 1040 line 11 | 532,000 − 4,000 | 528,000 |
| Form 8995-A lines 28, 31 | the qualified PTP income of Gulf Lantern alone: Permian Crest's loss waits with its passive loss | 5,000; 1,000 |
| Form 8995-A lines 33, 34, 36, 39 | 528,000 − 31,500; 4,000 + 11,000; 20% × 481,500; the smaller of 1,000 and 96,300 | 496,500; 15,000; 96,300; 1,000 |
| Form 1040 line 15 | 528,000 − 31,500 − 1,000 | 495,500 |
| Form 1040 line 16 | 15% × 15,000 = 2,250, and the tax on 480,500: 80,398 + 32% × (480,500 − 394,600) = 107,886 | 110,136 |
| Form 1116 lines 3a, 3b, 3c | the standard deduction; Schedule 1 line 26 | 31,500; 4,000; 35,500 |
| Form 1116 line 3e | wages 500,000; interest 10,000; dividends 5,000; the funds' gains 3,000 + 20,000, before the trust's losses; and the gross income on Schedule E, below: 171,000 | 709,000 |
| Form 1116 lines 3f, 3g, 7 | 8,000 ÷ 709,000; × 35,500; 8,000 − 401 | 0.0113; 401; 7,599 |
| Form 1116 line 18 | Worksheet for Line 18: 495,500 − 0.5946 × 15,000 of gain taxed at 15% | 486,581 |
| Form 1116 lines 19, 21 | 7,599 ÷ 486,581; × 110,136 | 0.0156; 1,718 |
| Form 1116 line 35, Schedule 3 line 1 | the tax paid is less than the limit | 800 |
| Form 8959 line 18 | 0.9% × (500,000 − 250,000) | 2,250 |
| Form 8960 line 8 | 10,000 + 5,000 + 5,000 + 12,000 | 32,000 |
| Form 8960 lines 10, 12, 17 | the part of the trust's fees that is for investments (cfr-26-2025::sec::s1.1411-4::g-4-iii); 32,000 − 3,000; × 3.8% | 3,000; 29,000; 1,102 |
| Form 1040 line 24 | 110,136 − 800 + 2,250 + 1,102 | 112,688 |
| Form 1040 line 25c | 8,330 − 1.45% × 500,000 = 1,080; and box 13 code B, 120 | 1,200 |
| Form 1040 line 26 | box 13 code A | 5,000 |
| Form 1040 line 34 | 108,000 + 1,200 + 5,000 − 112,688 | 1,512 |

Line 3e counts each fund's gross income once: its Schedule K-3 total less the interest, dividends and gains that are already in the sum. 30,000 (San Marcos) + 12,000 + 9,000 + 15,000 + 25,000 + 60,000 + 20,000 = 171,000.

The golden PDF of Schedule E is its first copy. The second page 2 is in the return that the app prints (`renderScenario.ts` without `--golden`); `tests/unit/federal/passThrough/manyK1s.test.ts` checks the same five funds on it.

## Compared with real examples

The Schedule K-3 is the first of its kind here (`documents/scheduleK3.ts`). It follows the blank 2025 form of the IRS, read on 2026-12-24: [Schedule K-3 (Form 1065)](https://www.irs.gov/pub/irs-prior/f1065sk3--2025.pdf). Kept: items A to E, the list of parts, the lines and columns of Part II Section 1 and Part III Section 4, the country rows under a line, and the code of the country. Different on purpose: the real form has 20 pages, and this prints the first page and the parts that hold an amount. No filled-in example was found to compare with.

## What this scenario does not show

Unit tests cover the variations: a trust's losses with no gains to use them (`tests/unit/federal/passThrough/trustLastYear.test.ts`) and its itemized deductions (`trustItemized.test.ts`); a publicly traded partnership that is sold, or has a loss from an earlier year (`publiclyTraded.test.ts`); two countries, qualified foreign dividends and interest expense on a Schedule K-3 (`tests/integration/passThroughScheduleK3.test.ts`); and more than one page of Form 8582 (`manyK1s.test.ts`).
