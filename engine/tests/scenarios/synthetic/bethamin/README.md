# bethamin — four Schedules K-1 and their California twins (synthetic)

Bethamin and Orrin Zeami file a joint return and live in San Diego, California. Every name and amount here is made up. There is no outside source and no answer key (`verification: "unverified"`). The main lines are worked by hand below, from the instructions, before they were compared with the engine; the other values in `expected.ts` and the golden PDFs are locked engine output.

They earn $210,000 and $120,000, rent their home and take the standard deduction. Four entities send each a federal Schedule K-1 and a California one:

- **Kestrel Lane Apartments LLC**: Bethamin manages it with two friends. Her share is a rental loss. She works on it, but her main work is her job, so the rental stays passive. With an income over $150,000 there is no $25,000 allowance.
- **Saltbush Brewing Inc**, an S corporation: Orrin owns 10% and does no work there, so its income is passive and lets part of the rental loss through.
- **Lindero Municipal Bond Fund LP**: interest only. California does not tax its Treasury interest and does tax the interest on other states' bonds.
- **Ridgeback Pipeline Partners LP**, publicly traded: a pool of its own, on neither Form 8582 nor FTB 3801 Parts I to VIII. Its amounts are the ones in the FTB 3801 instructions' example (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b04).

California starts from its own amounts: column (d) of each California Schedule K-1, and last year's California carryovers. So it holds back less of the rental loss than the federal return does, and FTB 3801 line 2(e) brings the difference to Schedule CA.

Forms that file: Form 1040, Schedules E, 1 and 2, Forms 7203, 8582, 8959, 8960 and 8995; Form 540, Schedule CA and FTB 3801.

Documents (made by `generate-docs.ts`): two W-2s (`docs/01` and `02`), four federal Schedules K-1 (`03` to `06`) and four California ones (`07` to `10`).

## The K-1s

| Entity | Item | Federal | California | Carried from 2024, federal and California |
| --- | --- | --- | --- | --- |
| Kestrel Lane | box 2, rental real estate | (30,000) | (24,000) | 4,000; 2,500 |
| Saltbush | box 1, business income | 20,000 | 19,000 | none |
| Saltbush | box 16 code D, distribution | 5,000 | 5,000 | |
| Lindero | box 5, taxable interest | 800 | 500 | none |
| Lindero | box 18 code A, tax-exempt interest | 12,000 | 7,000 of it is taxed | |
| Ridgeback | box 1, business income | 8,000 | 7,000 | 3,500; 5,000 |

Lindero's Schedule K-1 (565) puts both interest differences in column (c) of line 5: (300) + 7,000 = 6,700. Its statement splits them, because one goes in column B of Schedule CA line 2 and the other in column C.

## Hand check, federal

| Line | Rule | Value |
| --- | --- | --- |
| Form 7203 lines 5, 7, 15 | 60,000 + 20,000; less the 5,000 distributed | 80,000; 75,000; 75,000 |
| Form 8582 lines 1b, 1c, 1d | the apartments, Part IV | 30,000; 4,000; (34,000) |
| Form 8582 lines 2a, 3 | the brewery, Part V; 20,000 − 34,000 | 20,000; (14,000) |
| Form 8582 lines 4, 5, 6, 9 | income over $150,000: no allowance | 14,000; 150,000; 335,300; 0 |
| Form 8582 lines 10, 11 | all the passive income | 20,000; 20,000 |
| Form 8582 Part VII column (c) | 34,000 − 20,000, carried to 2026 | 14,000 |
| Schedule E line 28, apartments (g), brewery (h) | the loss allowed; the income | 20,000; 20,000 |
| Schedule E line 28, pipeline | 8,000 − 3,500 nonpassive in (k); 3,500 in (h); the 2024 loss on its PYA row in (g) | 4,500; 3,500; 3,500 |
| Schedule E line 41 | 28,000 − 23,500 | 4,500 |
| Form 1040 line 9 (and 11) | 330,000 + 800 + 4,500 | 335,300 |
| Form 8995 line 15 | 20% × 20,000 (line 14 is more) | 4,000 |
| Form 1040 line 15 | 335,300 − 31,500 − 4,000 | 299,800 |
| Form 1040 line 16 | 35,302 + 24% × (299,800 − 206,700) | 57,646 |
| Form 8959 line 18 | 0.9% × (330,000 − 250,000) | 720 |
| Form 8960 lines 8, 17 | 800 + 4,500; × 3.8% | 5,300; 201 |
| Form 1040 line 24 | 57,646 + 720 + 201 | 58,567 |
| Form 1040 line 34 | 60,000 + 90 withheld (4,875 − 1.45% × 330,000) − 58,567 | 1,523 |

## Hand check, California

| Line | Rule | Value |
| --- | --- | --- |
| FTB 3801 lines 1b, 1c, 1d | the apartments in California amounts | 24,000; 2,500; (26,500) |
| FTB 3801 lines 2a, 3 | the brewery; 19,000 − 26,500 | 19,000; (7,500) |
| FTB 3801 lines 4, 5, 6, 9 | federal modified AGI over $150,000: no allowance | 7,500; 150,000; 335,300; 0 |
| FTB 3801 lines 10, 11 | all the passive income | 19,000; 19,000 |
| FTB 3801 Part VII column (c) | 26,500 − 19,000, carried to 2026 | 7,500 |
| Side 2, Schedule E worksheet, apartments (c), (d) | the loss allowed | (19,000); (20,000) |
| Side 2, brewery (c), (d) | the income | 19,000; 20,000 |
| Side 2, "From PTP", nonpassive (c), (d) | 7,000 − 5,000; 8,000 − 3,500 | 2,000; 4,500 |
| Side 2, "From PTP", passive (c), (d) | the income that the carried loss uses, less that loss: both are on Schedule E here (in the example the loss is on Schedule D-1) | 0; 0 |
| Side 2 lines 2(c), 2(d), 2(e) | 2(d) is Schedule E line 41 | 2,000; 4,500; (2,500) |
| Schedule CA line 2b, columns B and C | the Treasury interest; the other states' interest | 300; 7,000 |
| Schedule CA line 5, column B | FTB 3801 line 2(e) | 2,500 |
| Form 540 line 17 | 335,300 − 2,800 + 7,000 | 339,500 |
| Form 540 line 19 | 339,500 − 11,412 (standard deduction, 2 × 5,706) | 328,088 |
| Form 540 line 31 | Schedule Y: 6,403.94 + 9.3% × (328,088 − 145,448) | 23,389 |
| Form 540 line 64 | 23,389 − 306 (2 exemptions × 153) | 23,083 |
| Form 540 line 111 | 23,083 − 21,000 withheld | 2,083 |

The California return checks another way too: California income is 330,000 of wages, 7,500 of interest and 2,000 from the K-1s, 339,500 in all.

## Compared with real examples

The California Schedules K-1 are the first of their kind here (`documents/californiaScheduleK1.ts`). They follow the blank 2025 forms of the Franchise Tax Board, read on 2026-12-24: [565](https://www.ftb.ca.gov/forms/2025/2025-565-k-1.pdf), [568](https://www.ftb.ca.gov/forms/2025/2025-568-k-1.pdf) and [100S](https://www.ftb.ca.gov/forms/2025/2025-100s-k-1.pdf). Kept: the title, the year at the top left, the form's code at the foot, the numbers, letters and labels of the lines, the five columns, and a statement for what a line is made of. Different on purpose: Side 1 prints only the items that the engine's facts hold, column (e) is blank for a California resident, and the capital account, the tables of the last side and the other states' taxes are left out. No filled-in example was found to compare with.

## What this scenario does not show

Unit tests cover the variations: a California basis or at-risk limit, a section 1231 gain, an interest sold in the year, several activities on one K-1, and a publicly traded partnership with a loss (`tests/unit/state/ca/3801/californiaK1s.test.ts`). A K-1 credit limited by FTB 3801-CR, a part-year resident and the elective tax credit (FTB 3804-CR) are not on this return.
