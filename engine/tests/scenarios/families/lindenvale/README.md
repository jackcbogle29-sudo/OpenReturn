# lindenvale

Written by `families/render.ts` from the recipe. Change the recipe, not this file.

A firmware engineer in Long Beach sold most of his Bitcoin and Ether in 2025, on an exchange that sends the new Form 1099-DA and from a wallet of his own that is reported to nobody, and earned staking rewards in both places. In 2024 he itemized: the state tax, and $800 a month to his congregation. California paid some of that state tax back, and he has not mentioned that refund or this year's gifts.

## 2025 documents

| Document                                         | File                                                                | In hand               |
| ------------------------------------------------ | ------------------------------------------------------------------- | --------------------- |
| Form W-2, Marlpit Robotics Inc.                  | [marlpit-w-2.pdf](docs/marlpit-w-2.pdf)                             | from the start        |
| Consolidated Form 1099, Stonequay Securities LLC | [stonequay-consolidated.pdf](docs/stonequay-consolidated.pdf)       | from the start        |
| Form 1099-DA, Coinhollow Exchange Inc.           | [coinhollow-1099-da.pdf](docs/coinhollow-1099-da.pdf)               | from the start        |
| Form 1099-MISC, Coinhollow Exchange Inc.         | [coinhollow-1099-misc.pdf](docs/coinhollow-1099-misc.pdf)           | from the start        |
| Form 1099-G, State Income Tax Refund Office      | [late/state-refunds-1099-g.pdf](docs/late/state-refunds-1099-g.pdf) | after the first check |

## Lines not confirmed outside the engine

None listed.

## Lines the engine gets wrong

- `schedule-1.0.line.8v`, `schedule-ca.1.line.b8v_federal`: The engine puts every Form 1099-MISC box 3 on line 8z: 1,847 there and 215 on line 8v. "Income from forks, staking, or mining" goes on line 8v (irs-1040-inst-2025::sec::line-8v::b01), and no fact can say that a box 3 is staking. Line 9 is the same.
