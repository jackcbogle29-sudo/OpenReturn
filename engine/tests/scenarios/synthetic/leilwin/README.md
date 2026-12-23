# leilwin (synthetic, unverified)

Leilwin Shipless is a made-up taxpayer. No filed return, benchmark case or IRS
test package stands behind her values. The lines below were worked by hand
first, and the engine agreed with each.

## Who she is

- Single, a full-year California resident (Alameda).
- One W-2 from Brightwater Instruments Inc., whose employee stock purchase plan
  sells its shares at 85% of the lower of the value at the grant and at the
  exercise.
- Three purchases, each with its Form 3922:

| Form 3922 | Granted (1) | Bought (2) | Value then (3) | Value at purchase (4) | Paid (5) | Shares (6) | Price at grant (8) | In 2025 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| June 2023 | 01/03/2023 | 06/30/2023 | 50.00 | 44.00 | 37.40 | 400 | 42.50 | 300 sold 09/15 for $21,300 |
| December 2024 | 07/01/2024 | 12/31/2024 | 60.00 | 80.00 | 51.00 | 200 | 51.00 | 200 sold 03/14 for $14,800 |
| June 2025 | 01/02/2025 | 06/30/2025 | 78.00 | 70.00 | 59.50 | 150 | 66.30 | none sold |

- One 1099-B from Harborline. Box 1e of each sale is the price she paid.
- W-2 box 1 is $185,800: $180,000 of salary and $5,800 from the March sale (box
  14, ESPP DISQ). Boxes 3 and 5 leave the $5,800 out, as the law does. The
  September sale's income is on no form.

## What it covers

- Form 3922 for shares held long enough and not, with a box 8 that is not box 5.
- Code B on Form 8949 for both sales, from the forms and not from an answer.
- Ordinary income in the W-2 and outside it: the rest goes on Schedule 1 line 8k.
- A sale below the value at the purchase, which makes income and a capital loss,
  and the wash sale question that the loss needs.
- A form with no sale, which changes nothing.
- California follows (FTB Pub. 1004), so Schedule CA has no adjustment.

With the two sales as the 1099-B prints them the return would show no question
and be wrong: federal tax $36,293 and California $14,400, together $1,639 too
high, and a Form 8960 that is not due.

## Hand check

| Line | Value | How |
| --- | --- | --- |
| June 2023 income | 2,250 | sold after 01/03/2025 and after 06/30/2024: the smaller of 300 × (50.00 − 42.50) = 2,250 and 21,300 − 11,220 = 10,080 |
| December 2024 income | 5,800 | sold within a year: 200 × (80 − 51), not limited to the gain |
| 8949 Part I row 1 | 10,200 / B / (5,800) / (1,200) | 200 × 51; 14,800 − 10,200 − 5,800 |
| 8949 Part II row 1 | 11,220 / B / (2,250) / 7,830 | 300 × 37.40; 21,300 − 11,220 − 2,250 |
| Sch D lines 7, 15, 16 | (1,200), 7,830, 6,630 | |
| 1040 line 1a | 185,800 | W-2 box 1 |
| Sch 1 lines 8k, 10 | 2,250 | 2,250 + 5,800 − 5,800 in the W-2 |
| 1040 lines 9, 11a | 194,680 | 185,800 + 6,630 + 2,250 |
| 1040 line 15 | 178,930 | − 15,750 |
| 1040 line 16 | 35,194 | 172,300 × 24% − 7,153 = 34,199; 6,630 × 15% = 994.50 |
| 1040 line 37 | 1,194 | 35,194 − 34,000 |
| 8959, 8960 | not filed | Medicare wages 180,000 and AGI 194,680 are under 200,000 |
| Sch CA line 8k column A | 2,250 | the federal line |
| 540 lines 17, 19 | 194,680, 188,974 | − 5,706 |
| 540 line 31 | 14,013 | 3,201.97 + 9.3% × (188,974 − 72,724) |
| 540 lines 64, 115 | 13,860, 140 | − 153; 14,000 withheld |

## Input documents

`generate-docs.ts` makes the five PDFs in `docs/` from the values in `facts.ts`.
Form 3922 and the 1099-B of stock sales are the first of their type.

### Compared with real examples

- [Form 3922, Rev. April 2025, Copy B](https://www.irs.gov/pub/irs-pdf/f3922.pdf),
  looked at as a picture: every cell, label and box number matches, in the same
  place. The instructions for the employee on its last page are left out.
- [Form 1099-B, Copy B](https://www.irs.gov/pub/irs-pdf/f1099b.pdf), its text: the
  statement has boxes 1a to 1e and 1g as columns, and boxes 4, 6 and 12 in a
  note. Left out: 1f (bonds), 2 and 3 (the section says the term), 5 (no
  noncovered sale), 7 to 11 and 13 to 16 (empty).
- [A tax preparer's guide to a broker's consolidated statement](https://community.freetaxusa.com/kb/articles/163-how-do-i-enter-a-1099-b-from-a-consolidated-broker-statement):
  the same columns, one section for each Form 8949 box, and a TOTALS line for
  each section. No broker's own statement was compared.
