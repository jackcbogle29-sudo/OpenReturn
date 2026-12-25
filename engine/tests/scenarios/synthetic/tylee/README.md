# tylee: Forms 1099-OID of four kinds (synthetic)

Tylee Brackenfell is single and lives in San Luis Obispo, California. Every name and amount here is made up. There is no outside source and no answer key (`verification: "unverified"`).

Tylee is a robotics engineer with a brokerage account and a bank CD. The broker sent a 1099-INT and a 1099-OID for each of three bonds; the bank sent one for the CD. Each form is a different case:

- **A Treasury inflation-protected note bought at a premium.** Its coupon ($1,187.50) and premium ($1,903.25) are on the 1099-INT, boxes 3 and 12; its inflation adjustment ($2,914.50) is OID, box 8. The premium is more than the coupon, so it also reduces the OID (decision schedule-b-1).
- **A corporate note with acquisition premium.** The broker printed the gross OID and the premium (box 6), so Schedule B subtracts an OID Adjustment.
- **A New York zero coupon bond.** Its OID is tax-exempt, net of box 6, and California taxes it (Schedule CA line 2 column C).
- **A CD closed early,** with a penalty (box 3) and federal and California backup withholding (boxes 4 and 14).

`hopwil` covers a bond whose printed OID is not the OID to report.

## Documents

Made by `generate-docs.ts` from the values in `facts.ts` (fake data): the W-2, the 1099-INT, and the 1099-OIDs, the broker's three as one PDF with a page for each bond. CUSIP numbers that start 999 are never given to an issuer.

## Compared with real examples

The first Form 1099-OID of the repository (`documents/form1099Oid.ts`).

- [IRS Form 1099-OID, Rev. January 2024](https://www.irs.gov/pub/irs-pdf/f1099oid.pdf), Copy B and its instructions for the recipient: ours has the same fourteen box labels, the calendar year, the FATCA box, the account number and the footnote that boxes 1 and 8 may not be the figure to report. "2nd TIN not." is on Copy A only, so ours has none.
- The 1099-OID pages that two brokers print with their statements, [JPMorgan](https://www.jpmorgan.com/content/dam/jpm/global/disclosures/taxinfo/instructions2020.pdf) and [Fidelity](https://www.fidelity.com/bin-public/060_www_fidelity_com/documents/taxes/2024-irs-1099-instructions-brokerage.pdf): the same box numbers and rules, among them that box 2 beside box 8 is Treasury interest.
- The comparison is of the text. No one has yet compared the layout with the official form by eye.
- Every fact the engine reads from the form is on it.

## Hand check

Worked by hand from the forms before the engine ran, and equal to its output. Each other line in `expected.ts` is locked engine output.

| Line | Rule | Value |
| --- | --- | --- |
| Schedule B line 1, Granite 1099-INT | 218.40 + 1,187.50 | 1,406 |
| Schedule B line 1, Granite 1099-OIDs | 2,914.50 + 1,260 + 450; the New York bond is not listed | 4,625 |
| Schedule B line 1, Harborline | CD | 640 |
| Schedule B line 1, Subtotal | 1,405.90 + 4,624.50 + 640.15 | 6,671 |
| OID Adjustment; ABP Adjustment | box 6 of the note; box 12 of the 1099-INT | 84; 1,903 |
| Schedule B lines 2 and 4, 1040 line 2b, 8960 line 1 | 6,670.55 − 84 − 1,903 | 4,684 |
| 1040 line 2a | 812.40 − 62.40 | 750 |
| Schedule 1 line 18, 8960 line 10 | CD penalty | 118 |
| 1040 line 11a | 412,000 + 4,684 − 118 | 416,566 |
| 1040 lines 15, 16 | less 15,750; × 35% − 30,452.75 | 400,816; 109,833 |
| 8959 line 18; 8960 line 17 | 212,000 × 0.9%; (4,684 − 118) × 3.8% | 1,908; 174 |
| 1040 line 24 | 109,833 + 1,908 + 174 | 111,915 |
| 1040 lines 25a, 25b, 25c, 33 | W-2; CD box 4; 8959 line 24 | 104,000; 35; 1,908; 105,943 |
| 1040 line 37 | 111,915 − 105,943 | 5,972 |
| Schedule CA line 2 column B | 1,187.50 + 2,914.50 − 1,903.25 | 2,199 |
| Schedule CA line 2 column C | the New York bond | 750 |
| 540 lines 17, 19 | 416,566 − 2,199 + 750; less 5,706 | 415,117; 409,411 |
| 540 line 31 | 30,986.19 + 10.3% × 37,932 | 34,893 |
| 540 line 32 | 153, less 6 for each 2,500 of federal AGI over the limit | 0 |
| 540 line 71 | 34,000 + CD box 14 | 34,012 |
| 540 line 111 | 34,893 − 34,012 | 881 |
