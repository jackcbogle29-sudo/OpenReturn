# hollowell

Written by `families/render.ts` from the recipe. Change the recipe, not this file.

An engineer and a nurse near Austin with two children, $435,000 of income in 2025 after a promotion and a large stock vest. They itemize for the mortgage and the property tax. Everything has arrived but the letter of the bank that holds their savings and a CD.

## 2025 documents

| Document                                                 | File                                                                    | In hand               |
| -------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------- |
| Form W-2, Larkmoor Instruments Inc.                      | [larkmoor-w-2.pdf](docs/larkmoor-w-2.pdf)                               | from the start        |
| Form W-2, Pecan Bend Clinic PLLC                         | [pecan-bend-w-2.pdf](docs/pecan-bend-w-2.pdf)                           | from the start        |
| Form 1099-INT, First Prairie Bank                        | [late/first-prairie-1099-int.pdf](docs/late/first-prairie-1099-int.pdf) | after the first check |
| Consolidated Form 1099, Harrowick Brokerage Services LLC | [harrowick-consolidated.pdf](docs/harrowick-consolidated.pdf)           | from the start        |
| Form 1098, Cedar Gate Mortgage Co.                       | [cedar-gate-1098.pdf](docs/cedar-gate-1098.pdf)                         | from the start        |

## Lines not confirmed outside the engine

None listed.

## Lines the engine gets wrong

- `schedule-a.0.line.5d_total_state_local_taxes`, `schedule-a.0.line.5e_salt_cap`, `schedule-a.0.line.7_total_taxes`: The engine adds lines 5a and 5b with their cents, 14,122.51, so the form shows 14,123 under 2,860 and 11,262. "Add lines 5a through 5c" (irs-1040sa-face-2025::sec::face-page-1::b01) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").
