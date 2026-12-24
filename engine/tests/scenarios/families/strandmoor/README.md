# strandmoor

Written by `families/render.ts` from the recipe. Change the recipe, not this file.

A pharmacist and a bridge engineer in Long Beach with two teenagers, a condo that they let when they moved out in 2019 and a small share of a college friend's car washes. In May 2024 they sold shares, with a gain of $90,000, to build a room over the garage; in 2025 they sold nothing. Two raises, less interest at the old bank, a new online account, four payers whose names are spelled another way, no more heat pump credit, no clothes given away, a daughter of 17: nearly every number moved, every form is in, and nothing is worth a question.

## 2025 documents

| Document                                                      | File                                                          | In hand        |
| ------------------------------------------------------------- | ------------------------------------------------------------- | -------------- |
| Form W-2, Vetchling Bay Medical Group                         | [vetchling-bay-w-2.pdf](docs/vetchling-bay-w-2.pdf)           | from the start |
| Form W-2, BROCKSPAN ENGINEERS, INC.                           | [brockspan-w-2.pdf](docs/brockspan-w-2.pdf)                   | from the start |
| Form 1099-INT, Alderstone National Bank                       | [alderstone-1099-int.pdf](docs/alderstone-1099-int.pdf)       | from the start |
| Form 1099-INT, Kittiwake Online Bank                          | [kittiwake-1099-int.pdf](docs/kittiwake-1099-int.pdf)         | from the start |
| Consolidated Form 1099, HARROWICK                             | [harrowick-consolidated.pdf](docs/harrowick-consolidated.pdf) | from the start |
| Schedule K-1 (Form 1065), SUDS HARROW CAR WASH PARTNERS, L.P. | [suds-harrow-k-1-1065.pdf](docs/suds-harrow-k-1-1065.pdf)     | from the start |
| Form 1098, Winterbourne Loan Servicing LLC                    | [winterbourne-1098.pdf](docs/winterbourne-1098.pdf)           | from the start |
| Form 1098, Cedar Gate Mortgage Co.                            | [cedar-gate-1098.pdf](docs/cedar-gate-1098.pdf)               | from the start |

## Lines not confirmed outside the engine

None listed.

## Lines the engine gets wrong

- `form-540.line.19_taxable_income`: The engine carries the cents of the Treasury interest (871.35, Schedule CA line 2b) and of the mortgage interest (17,257.44): 547,175.65 - 33,306.45 = 513,869.20, so line 19 shows 513,869 under 547,176 and 33,306. "Subtract line 18 from line 17" (ca-540-face-2025::sec::face-page-2::b02) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").
