# merrisloane

Written by `families/render.ts` from the recipe. Change the recipe, not this file.

Lucan Merrisloane owns 60% of a stage-rigging firm in Oxnard, California, an S corporation, and his wife Odile teaches two French courses at a community college. The firm's accountant filed for more time, so its Schedule K-1, two thirds of the couple's income, is not in yet. In 2024 they sold old railroad shares for a new roof and a kitchen; in 2025 they sold nothing.

## 2025 documents

| Document                                                   | File                                                                    | In hand               |
| ---------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------- |
| Form W-2, Orielthorpe Stage Rigging Inc.                   | [orielthorpe-w-2.pdf](docs/orielthorpe-w-2.pdf)                         | from the start        |
| Form W-2, Santa Lirio Community College District           | [santa-lirio-w-2.pdf](docs/santa-lirio-w-2.pdf)                         | from the start        |
| Schedule K-1 (Form 1120-S), Orielthorpe Stage Rigging Inc. | [late/orielthorpe-k-1-1120-s.pdf](docs/late/orielthorpe-k-1-1120-s.pdf) | after the first check |
| Consolidated Form 1099, Stonequay Securities LLC           | [stonequay-consolidated.pdf](docs/stonequay-consolidated.pdf)           | from the start        |
| Form 1099-INT, Copperline Savings Bank                     | [copperline-1099-int.pdf](docs/copperline-1099-int.pdf)                 | from the start        |
| Form 1098, Winterbourne Loan Servicing LLC                 | [winterbourne-1098.pdf](docs/winterbourne-1098.pdf)                     | from the start        |

## Unusual, and meant

- santa-lirio-w-2: A California college district: its staff are in no State Disability Insurance, so box 14 shows none.

## Lines not confirmed outside the engine

None listed.

## Lines the engine gets wrong

- `schedule-a.0.line.5d_total_state_local_taxes`, `schedule-ca.4.page2.taxes_5d_federal`, `schedule-ca.4.page2.taxes_5e_additions`, `schedule-ca.4.page2.taxes_7_additions`, `schedule-ca.5.page2.total_itemized_17_additions`: The engine adds the lines of Schedule A with their cents: 24,367.64 + 9,970.82 + 438 is 34,776.46, so line 5d shows 34,776 under 24,368, 9,971 and 438, and Schedule CA takes that on. "Add lines 5a through 5c" (irs-1040sa-face-2025::sec::face-page-1::b01) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").
