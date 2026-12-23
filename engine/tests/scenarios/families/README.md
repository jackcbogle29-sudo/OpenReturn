# Test families

A family is one made-up household in two linked tax years: last year's (2024) return, this year's (2025) documents and answers, the return they must give, and what the year-over-year check must ask. One recipe file holds both years. `defineFamily()` makes a normal scenario of it, so every test and script runs on it.

| File | Who writes it |
| --- | --- |
| `<name>/index.ts` | The author: the recipe. Copy `tillbrook/` |
| `<name>/lastYear.ts` | The author: each question a careful preparer would ask, and each change that needs none (`ExpectedLastYearCheck`) |
| `<name>/expected.ts` | A checker who has not seen the engine's numbers: the forms to file, and the lines that something outside the engine confirms. The author starts it with `files` and `lines: {}` |
| `<name>/docs/`, `<name>/README.md` | `render.ts`, never by hand |

```bash
# from engine/
npx tsx tests/scenarios/families/render.ts <name> --out=<folder outside the repo>
npx vitest run tests/unit/families.test.ts -t <name>    # every rule, with a sentence for each mistake
npm test -- <name>
```

## A source

```ts
source("1099-int", "first-prairie", {
  both: { box8: 310.2 }, // the same in both years
  lastYear: { box1: 1840.12 }, // leave out a year that had no document
  thisYear: { box1: 1502.4 },
}, { layout: "letter", to: "joint", late: true })
```

| Option | Meaning |
| --- | --- |
| `layout` | A look from the table below, the same in both years. Default: the first |
| `to` | `"taxpayer"` (default), `"spouse"`, `"joint"`, or a dependent's first name |
| `late` | This year's document has not arrived when the check first runs |
| `printedAs` | `{ lastYear: "FIRST PRAIRIE BANK, N.A." }`: one of the issuer's other spellings |
| `oldAddress` | Sent to last year's address |
| `id` | A name of its own for a second document of one kind from one issuer |
| `noFacts` | The app records nothing from it: the answers hold what it says (the Form 1098 of a rental) |
| `quality` | The image made of it outside the repo: `"scan"`, `"photo"`, `"hard-photo"`, `"fuzzy"`, `"fax"` |

The issuer and the family give every name, address, tax ID and account number: typing one does not compile. Boxes have their form's numbers, amounts have cents, and a blank box is left out. Dates are `MM/DD/YYYY` (a closing date is `YYYY-MM-DD`). `formTypeSpec.ts` names the full type of each kind.

| Kind | Layouts | One year's value |
| --- | --- | --- |
| `w-2` | `irs` `four-up` `stacked` | `{ ...pay("thisYear", { gross: 91_200, pretax: 2340, deferred: 5472, state: "CA" }), box2: 10_214.36, box17: 4120.5 }` |
| `1099-int` | `irs` `letter` | `{ box1: 1688.41, box3: 120, box4: 40.5, box8: 310.2 }`; the letter can list `accounts: [{ accountNumber: "****0318", description: "Money Market", box1: 1688.41 }]` that add up to the boxes |
| `1099-div` | `irs` | `{ box1a: 2410.18, box1b: 1902.77, box2a: 640.02, box5: 88.1, box7: 31.4 }` |
| `consolidated` | `columns` `ledger` | `{ dividends: { box1a: 1204.5 }, interest: { box1: 88.12 }, sales: [{ box: "partII.boxD", trade: { tradeId: "hr-1", description: "120 sh Plumbline Tools", quantity: 120, dateAcquired: "03/14/2022", dateSold: "09/18/2025", proceeds: 8412.6, costBasis: 6120.35 } }] }`; also `corrected`, `dividendPayments`, `interestPayments` |
| a wash sale, in `sales` | | `trade: { ..., adjustmentCode: "W", adjustmentAmount: 400 }` |
| ESPP shares, in `sales` | | `box: "partI.boxA", stockPlan: "ESPP", trade: { ..., adjustmentCode: "B", adjustmentAmount: -1350 }`: the pay that box 1e leaves out |
| RSU shares, in `sales` | | `box: "partI.boxB", stockPlan: "RSU"`, with the value at vest as `costBasis` |
| `1099-da` | `exchange` | `{ sales: [{ box: "partII.boxK", code: "4H95J0R2X", trade: { tradeId: "btc-1", description: "Bitcoin", quantity: 0.0814, dateAcquired: "03/14/2022", dateSold: "09/18/2025", proceeds: 8412.6, costBasis: 6120.35 } }] }` |
| `1099-b-futures` | `irs` | `{ box8: 9120.5, box9: -410, box10: 230.75, box11: 9761.25 }` |
| `1099-r` | `irs` `custodian` | `{ box1: 24_000, box2a: 24_000, box4: 2400, box7: "7", box7IraSepSimple: true }`; `more: [{ ... }]` holds other distributions of the same payer |
| `ssa-1099` | `ssa` | `{ box3: 28_440, box4: 0, box5: 28_440, box6: 2844 }`, issuer `"ssa"` |
| `1099-nec` | `irs` | `{ box1: 18_250 }`; `businessId` ties it to a Schedule C answer |
| `1099-misc` | `irs` | `{ box2: 41_306.22 }`; `rentalPropertyId` or `businessId` ties it to an activity |
| `1099-g` | `irs` `mailer` | `{ box1: 9900, box4: 990, box10a: "CA" }`, or `{ box2: 420, box3: "2024" }` |
| `1099-k` | `irs` | `{ box1a: 48_110.75, box1b: 12_004, box2: "5814", box3: 1204 }` |
| `1099-q` | `irs` | `{ box1: 14_800, box2: 3920.5, box3: 10_879.5, box5b: true }`. No fact holds it: the filer answers whether it is taxed |
| `1099-s` | `irs` | `{ box1: "2025-06-30", box2: 512_000, box3: "77 Test Orchard Lane, Round Rock, TX" }` |
| `1099-sa` | `irs` | `{ box1: 1840.22, box3: "1", box5: "HSA" }` |
| `w-2g` | `irs` | `{ box1: 6200, box2: "05/17/2025", box3: "Slot machine", box4: 1488 }` |
| `1098` | `irs` `servicer` | `{ box1: 17_204.61, box2: 402_118.3, box3: "08/12/2021", box7SameAddress: true }`; the servicer can print an `account` with escrow and principal. The app holds one: the interest of several adds up, and the first gives boxes 2 and 3 |
| `1098-e` | `irs` | `{ box1: 1920.44 }` |
| `1098-t` | `irs` | `{ box1: 11_400, box5: 4000, box8: true }`, to the student |
| `1095-a` | `irs` | `{ marketplaceId: "CA-90-0001", policyNumber: "MF-2025-00417", policyStartDate: "01/01/2025", policyEndDate: "12/31/2025", coveredIndividuals: [{ name: "Nora Sample", startDate: "01/01/2025", endDate: "12/31/2025" }], months: Array.from({ length: 12 }, () => ({ enrollmentPremium: 912.4, slcspPremium: 1048.15, advancePayment: 610 })), annualTotals: { enrollmentPremium: 10_948.8, slcspPremium: 12_577.8, advancePayment: 7320 } }` |
| `3921` | `irs` | `{ box1: "02/01/2021", box2: "05/15/2025", box3: 4.2, box4: 31.75, box5: 800 }` |
| `k-1-1065` | `irs` `software` | `{ boxes: [{ box: "1", amount: 14_210 }, { box: "5", amount: 318 }, { box: "20", code: "Z" }], section199A: { qualifiedBusinessIncome: 14_210 }, finalK1: true }` |
| `k-1-1120-s`, `k-1-1041` | `irs` | The same shape, with that form's box numbers |
| `care-statement` | `letter` | `{ amountPaid: 9400, householdEmployee: false }` |
| `foreign-account` | `bank` | `{ currency: "NOK", monthEnd: [81_000, ...eleven more], interest: [{ date: "12/31/2025", amount: 1340.1, taxWithheld: 134 }] }`; for 2024 also `interestInDollars`, as the return reports it |

A value that the chosen layout does not print fails the test: `accounts` needs `letter`, `account` needs `servicer`, a W-2's `earnings` need `stacked`. `documents/README.md` says what each layout was compared with.

## Issuers

Pick one by its id: two families can share a payer. `issuers.ts` has their towns, spellings and near misses. An issuer of one family only is `ownIssuer(familyNumber, 1, { id, name, street, city, state, zip, phone })`.

| Group | Ids |
| --- | --- |
| Employers, clients | TX `larkmoor` `pecan-bend` `thornwick` `brackenhall` `sorrel-fork` `dunmere`; CA `marrowfield` `delverton` `quillstone` `tarnbrook` `cinderbrook`; `halvergate` (FL) `norringham` (WA) `ellerbeck` `salt-hollow` (TN) `wexcombe` (a college, FL) |
| Banks | `first-prairie` `tallowfield` `alderstone` `alderstone-prairie-city` (another bank) `marshgate`, renamed `kestrel-row` in 2025, `copperline` `mossgate` `juniper-flat` `fjellvik` (Norway) |
| Brokers, funds | `harrowick` `stonequay` `vellacott` `coinhollow` (crypto) `thornlake-i` `thornlake-ii` `harrowick-equity` (another payer than `harrowick`) |
| Lenders, plans | `cedar-gate` `winterbourne` (mortgages) `penwick` (student loans) `ashlarton` `caprock-educators` (retirement) `clearfern` (HSA) `beacon-acre` (529) `meadowfern` (health) |
| Others | `ssa` `state-benefits` `swiftlark` (cards) `keystile` (title) `silver-juniper` (casino) `pebblewick` (preschool) |

## The rest of the recipe

- **`pay(year, { gross, pretax, deferred, healthPlanCost, state })`** gives boxes 1, 3 to 6, 12, 13, 15 and 16 of a W-2, and box 14 in California. Add box 2, and box 17 in a state with an income tax.
- **`answers`** are the 2025 facts that no document prints: `["use_tax", "use_tax.owed_amount", 0]`. Keys and types are in `src/facts/kinds/`. The test names each answer that is still missing.
- **`answersWhenAsked`** are facts that the filer gives only when the year-over-year check asks: this filer's share of a joint amount, or the right amount after a wrong 0. They go over `answers`.
- **`decisions`** go over the usual ones in `defineFamily.ts`: the standard deduction, no digital assets, no foreign account, a full-year resident of California when the address is there. A document sets its own (a sale's Form 8949 box).
- **What may differ between the years** (`address`, `filingStatus`) takes `{ lastYear, thisYear }`. A dependent has `onReturn: { thisYear: false }` in a year that does not claim them, and `answers` over the usual ones.
- **`lastYear`** holds the 2024 lines, typed in whole dollars from a checked calculation. A blank line is left out. The test checks that they add up and equal the 2024 documents; `noDocument` explains an amount that none shows. The payers it names come from the 2024 sources. Set `copiesInPacket`, `hasHouseholdEmployee`, `foreignAccount`, `k1s`, `rentals`, `businesses` and `other` (carryovers) as the story needs.
- **`packet: {}`** also draws the 2024 return as a PDF. With `preparer` it is a preparer's packet with masked numbers. It needs every line that the forms print (`packet.lines`), and has no Schedule C or E and no California form.
- **`lastYear.ts`** names each change by the id that the check gives it: `form.investment.first-prairie-bank` (or `form.wages`, `.k1`, `.retirement`, `.childcare`, `.rental`, `.business`; the payer's 2024 name in lower case, with hyphens and no legal ending), `line.wages`, `household.dependent.<first-last>`, `carry.<2025 fact key>`, and `note.` for what is explained and not asked. A late document needs an entry with the outcome `document_arrives`.
- **`number`** is the family's own, 1 to 24. It gives the SSNs. The phone is `555-01xx` and not an issuer's.
