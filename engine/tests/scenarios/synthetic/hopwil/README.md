# hopwil: a stripped bond whose printed OID is too high (synthetic)

Hopwil Tarrensen is single and lives in Folsom, California. Every name and amount here is made up. There is no outside source and no answer key (`verification: "unverified"`).

Hopwil bought a Treasury STRIPS from another holder in 2012. The broker figures the OID on the form as if the filer were the original holder ($1,480), and "You must refigure OID shown on the Form 1099-OID you receive for a stripped bond" (`irs-pub-550-2025::sec::stripped-bonds-and-coupons::b04`). The broker figured the right amount from the purchase price: $1,105.60. So the answer to "is the printed OID right?" is no, and each bond then has its own answer: the broker's figure for the STRIPS, `as_printed` for the CD.

The taxable interest is $1,417.60, under $1,500. Schedule B files all the same, because the return reports less OID than the form shows (`irs-1040sb-inst-2025::sec::general-instructions::b01`).

`tylee` covers the other boxes of the form.

## Documents

Made by `generate-docs.ts` from the values in `facts.ts` (fake data): the W-2 and the two 1099-OIDs. The generator is compared with real examples in `tylee`'s README. The refigured OID is an answer, not a document.

## Hand check

Worked by hand from the forms before the engine ran, and equal to its output. Each other line in `expected.ts` is locked engine output.

| Line                                   | Rule                                                 | Value             |
| -------------------------------------- | ---------------------------------------------------- | ----------------- |
| Schedule B line 1                      | as printed: STRIPS; CD; Subtotal                     | 1,480; 312; 1,792 |
| OID Adjustment                         | 1,480 − 1,105.60                                     | 374               |
| Schedule B lines 2 and 4, 1040 line 2b | 1,792 − 374                                          | 1,418             |
| 1040 lines 11a, 15                     | 79,000 + 1,418; less 15,750                          | 80,418; 64,668    |
| 1040 line 16                           | tax table, 64,650 to 64,700: 5,578.50 + 22% × 16,200 | 9,143             |
| 1040 line 34                           | 9,420 − 9,143                                        | 277               |
| Schedule CA line 2 column B            | the OID reported on the STRIPS, not the printed one  | 1,106             |
| 540 lines 17, 19                       | 80,418 − 1,106; less 5,706                           | 79,312; 73,606    |
| 540 line 31                            | tax table, 73,551 to 73,650: 3,201.97 + 9.3% × 876   | 3,283             |
| 540 lines 48, 111                      | less the 153 exemption credit; less 3,100 withheld   | 3,130; 30         |
