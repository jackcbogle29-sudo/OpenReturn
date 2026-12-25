# alivia: a home and half of an inherited lot, each with a Form 1099-S (synthetic)

Alivia and Dorrin Renshaw are married, file jointly and live in California all year. Every name and amount here is made up. There is no outside source and no answer key: the lines in the hand check below were worked from the instructions, and every other value is the engine's output, locked (`verification: "unverified"`).

**The home.** In August 2012 they bought a house in San Mateo for $820,000 and lived in it until they sold it on April 25, 2025 for $1,610,000. From 2016 to 2019 a room was Dorrin's home office (Schedule C, inside the living area), with $18,400 of depreciation. The Form 1099-S shows $2,350 of the property tax that they had paid in advance as the buyer's part. The gain is $623,000. The $18,400 cannot be excluded, and the $500,000 limit covers part of the rest, so $123,000 is taxed, $18,400 of it as unrecaptured section 1250 gain.

**The lot.** Alivia and her brother inherited a lot in Nevada City in 2021 and sold it on September 12, 2025 for $480,000. Her Form 1099-S shows the whole price; half is hers. Form 8949 reports the form's $480,000 in two rows: her half, and her brother's half taken out with code N. The escrow company withheld California tax on her half (Form 593).

They bought the Folsom home in June 2025 with a $600,000 loan (Form 1098), and they itemize.

Forms that file: Form 8949, Schedule D, Schedule A, Form 8959, Form 8960, Schedule 2, Form 1040, Schedule CA (540), Form 540. Schedule D (540) does not file: no California amount differs.

## Inputs

| Input | Amounts or answer |
| --- | --- |
| Form 1099-S, Sutter Pines Title (`docs/01-1099-s-sutter-pines-title.pdf`) | box 1 04/25/2025, box 2 $1,610,000, box 6 $2,350 |
| Form 1099-S, Gold Country Escrow (`docs/02-1099-s-gold-country-escrow.pdf`) | box 1 09/12/2025, box 2 $480,000 |
| Form 1098, American River Home Loans (`docs/03-1098-american-river-home-loans.pdf`) | box 1 $21,000, box 2 $600,000, box 3 06/20/2025 |
| W-2, Granite Mesa Software (Alivia; no PDF) | box 1 $190,000, box 2 $44,000, box 17 $16,500 |
| W-2, Folsom Lake Structural Engineers (Dorrin; no PDF) | box 1 $170,000, box 2 $38,000, box 17 $13,500 |
| Form 593 (no PDF) | line 37 $7,992 |
| The home (stated) | paid 820,000, closing costs 9,500, kitchen 64,000, roof 21,500, depreciation 18,400; commissions 80,500, escrow, title and transfer tax 9,900 |
| Exclusion answers (stated) | both owned it and lived there, no other exclusion in 2 years, no nonqualified use |
| The lot, her half (stated) | price 240,000, value in 2021 205,000, selling expenses 15,600, never depreciated |
| Property tax paid in 2025 (stated) | 6,445 (San Mateo, February) + 7,755 (Folsom, December) = 14,200 |

`generate-docs.ts` draws the three PDFs. The keys of the two Forms 1099-S are the ones that Cade's `ingest-1099-s` makes, so the ingest eval reads them.

## Hand check

| Line | Rule | Value |
| --- | --- | --- |
| 8949 row 1 (e) | 820,000 + 9,500 + 64,000 + 21,500 − 18,400 | 896,600 |
| 8949 row 1 (g), code EH | gain 1,610,000 − 896,600 − 90,400 = 623,000; exclusion the smaller of 623,000 − 18,400 = 604,600 and 500,000; −(90,400 + 500,000) | (590,400) |
| 8949 row 1 (h) | 1,610,000 − 896,600 − 590,400 | 123,000 |
| 8949 row 2 (h), code E | 240,000 − 205,000 − 15,600 | 19,400 |
| 8949 row 3, code N | 480,000 − 240,000, taken out | 240,000; (240,000); 0 |
| 8949 line 2 (d) | 1,610,000 + 480,000: the two forms | 2,090,000 |
| Schedule D lines 15 and 16 | 123,000 + 19,400 | 142,400 |
| Schedule D line 19 | the home's depreciation; the lot has none | 18,400 |
| 1040 line 11a | 190,000 + 170,000 + 142,400 | 502,400 |
| Schedule A line 5a | 16,500 + 13,500 + 7,992 (Form 593, decision schedule-a-1) | 37,992 |
| Schedule A line 5b | 14,200 − 2,350 | 11,850 |
| Schedule A line 5e | 40,000 − 30% × (502,400 − 500,000); line 5d (49,842) is more | 39,280 |
| Schedule A line 17, 1040 line 12e | 39,280 + 21,000 | 60,280 |
| 1040 line 15 | 502,400 − 60,280 | 442,120 |
| 1040 line 16 | Schedule D Tax Worksheet: 442,120 − 142,400 = 299,720 at the rates: 35,302 + 24% × (299,720 − 206,700) = 57,626.80; 18,400 × 24% = 4,416; 124,000 × 15% = 18,600 | 80,643 |
| 8959 line 18 | (360,000 − 250,000) × 0.9% | 990 |
| 8960 line 17 | 142,400 × 3.8%; the smaller of 142,400 and 502,400 − 250,000 | 5,411 |
| 1040 line 24 | 80,643 + 990 + 5,411 | 87,044 |
| 1040 line 37 | 87,044 − 82,000; the withholding is over 90% of the tax, so no penalty | 5,044 |
| Schedule CA Part II line 30 | 60,280 − 37,992 state tax + 10,562 (the property tax over the federal limit); California AGI is under the $504,411 limit | 32,850 |
| 540 line 19 | 502,400 − 32,850 | 469,550 |
| 540 line 31 | Schedule Y: 6,403.94 + 9.3% × (469,550 − 145,448) = 36,545.43 | 36,545 |
| 540 line 48 | 36,545 − 2 × 153 | 36,239 |
| 540 line 73 | Form 593 | 7,992 |
| 540 line 97 | 30,000 + 7,992 − 36,239 | 1,753 |
