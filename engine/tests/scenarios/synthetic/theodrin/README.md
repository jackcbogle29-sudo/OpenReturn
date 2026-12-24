# theodrin: a rental house sold at a gain, with losses carried from earlier years (synthetic)

Theodrin Maddock is single and lives in Clovis, California all year. Every name and amount here is made up. There is no outside source and no answer key: the lines in the hand check below were worked from the instructions, and every other value is the engine's output, locked (`verification: "unverified"`).

In February 2014 he bought a house in Fresno for $320,000 ($80,000 of it land) and rented it out until he sold it on August 8, 2025 for $600,000. He has taken $100,000 of straight line depreciation, $5,000 of it in 2025. His wages were too high for the $25,000 allowance, so $20,000 of losses of earlier years were not allowed, federal and California. The sale is an entire disposition with an overall gain: the 2025 loss and the carried losses are all allowed.

The Form 1099-S shows one price. Form 4797 takes the building and the land apart, because only the building was depreciated: the price and the selling expenses split by the county's values, $400,000 and $200,000.

Forms that file: Form 4797, Schedule D, Form 8582, Schedule E, Schedule 1, Form 8960, Schedule 2, Form 1040, FTB 3801, Schedule CA (540), Form 540. Schedule D-1 and Schedule D (540) do not file: no California amount differs.

## Inputs

| Input | Amounts or answer |
| --- | --- |
| Form 1099-S, San Joaquin Escrow (`docs/01-1099-s-san-joaquin-escrow.pdf`) | box 1 08/08/2025, box 2 $600,000 |
| W-2, Kings River Irrigation Controls (no PDF) | box 1 $200,000, box 2 $95,000, box 17 $26,000 |
| Form 593 (no PDF) | line 37 $19,980 |
| The rental (stated) | rents 12,000; expenses 17,000 (insurance 1,100, interest 5,200, repairs 2,400, taxes 3,300, depreciation 5,000); active participation; loss carried 20,000, federal and California; sold whole |
| The sale (stated) | building: price 400,000, cost 240,000, expenses 24,000, depreciation 100,000; land: price 200,000, cost 80,000, expenses 12,000 |
| Section 1231 losses of 2020 to 2024 (stated) | 0 |

`generate-docs.ts` draws the PDF. The keys are the ones that Cade's `ingest-1099-s` and `record-real-estate-sale` make.

## Hand check

| Line | Rule | Value |
| --- | --- | --- |
| 4797 line 1a | the Form 1099-S | 600,000 |
| 4797 line 24 (building) | 400,000 − (240,000 + 24,000 − 100,000) | 236,000 |
| 4797 line 2 (land) | 200,000 − (80,000 + 12,000) | 108,000 |
| 4797 line 7, Schedule D line 11 | 236,000 + 108,000; no additional depreciation, so no recapture | 344,000 |
| Schedule D line 19 | the smaller of the depreciation (100,000) and the building's gain (236,000) | 100,000 |
| Schedule E line 21 | 12,000 − 17,000 | (5,000) |
| 8582 lines 1a, 1b, 1c, 3 | gain, 2025 loss, carried loss; 344,000 − 5,000 − 20,000 | 344,000; 5,000; 20,000; 319,000 |
| Schedule E lines 22 and 26 | line 3 of Form 8582 is income: all losses are allowed | (25,000) |
| 1040 line 11a | 200,000 + 344,000 − 25,000 | 519,000 |
| 1040 line 15 | 519,000 − 15,750 | 503,250 |
| 1040 line 16 | Schedule D Tax Worksheet: 503,250 − 344,000 = 159,250 at the rates: 17,651 + 24% × (159,250 − 103,350) = 31,067; the 100,000 fills the 24% bracket (38,050 × 24% = 9,132) and the rest takes 25% (61,950 × 25% = 15,487.50); 244,000 × 15% = 36,600; 92,286.50 | 92,287 |
| 8960 lines 8 and 17 | 344,000 − 25,000 = 319,000; × 3.8% | 319,000; 12,122 |
| 1040 line 24 | 92,287 + 12,122 | 104,409 |
| 1040 line 37 | 104,409 − 95,000; the withholding is over 90% of the tax, so no penalty | 9,409 |
| FTB 3801 lines 1a, 1b, 1c, 3 | the same amounts for California (decision 3801-2) | 344,000; 5,000; 20,000; 319,000 |
| FTB 3801 Side 2, Schedule E worksheet, line 2(e) | (25,000) − (25,000) | 0 |
| 540 line 17 | no Schedule CA adjustment | 519,000 |
| 540 line 19 | 519,000 − 5,706 | 513,294 |
| 540 line 31 | Schedule X: 38,638.27 + 11.3% × (513,294 − 445,771) = 46,268.37 | 46,268 |
| 540 line 32 | 153 less 6 for each 2,500 of AGI over 252,203: none left | 0 |
| 540 line 111 | 46,268 − 26,000 − 19,980 | 288 |
