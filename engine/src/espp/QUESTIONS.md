# Questions: employee stock purchase plan shares (Form 3922)

Decisions with two texts are rows of `DECISIONS.md`. The wash sale question is decision 8949-4.

## Not figured

1. **A gift, or the owner's death.** Both make ordinary income (`cfr-26-2025::sec::s1.423-2::k-3-ex5`, ex7, ex8), and it needs the value of the shares that day. `otherDisposition` true is a gap on Schedule 1 line 8k. A transfer to a spouse or in a divorce is no disposition (`usc-26-2025::sec::s424::c-4`), so the question leaves it out.
2. **A sale to meet a conflict-of-interest rule** counts as held long enough (`usc-26-2025::sec::s421::d`; `irs-pub-525-2025::sec::statutory-stock-options::b05`). It needs a certificate of divestiture, which only federal officers get. Not asked.
3. **A broker's row that mixes plan shares with other shares.** The lots must add up to the row, so the answer is asked again and no return is printed. A CPA must split the row.
4. **A plan that is not a section 423 plan** sends no Form 3922. The discount was wages when the shares were bought (`usc-26-2025::sec::s83::a`), so the sale makes no income and only the basis is wrong: `<trade key>.correct_basis` (federal/8949/correctBasis.ts).

## Small differences

5. **Two Forms 3922 with the same boxes 1 and 2** (one purchase moved in two parts) share a key, so the second replaces the first, as a corrected form should. Cade adds box 6 of both; without that, the shares sold can exceed box 6, and the answer is asked again.
6. **Box 6 is checked against this year's sales only.** Shares sold in an earlier year are not on file.
7. **A stated basis after a spin-off.** The income of shares held long enough still compares box 1d with the full price paid (`usc-26-2025::sec::s423::c-1`), not with the price less the part that went to the new company's shares. It matters only when the gain is the smaller amount. More widely, a stated basis settles the basis alone: the income stays what the form and the share count make, so Cade checks the share count and a split before asking for it.
8. **Line 8k income and earned income.** Pub. 525 says to report it "as wages" on line 8k (`irs-pub-525-2025::sec::statutory-stock-options::b06`, for an incentive stock option). The earned income credit, the dependent care credit and the IRA limit read Form 1040 line 1z or the W-2, which leave it out, as their worksheets say. No effect on a person with wages above those limits.
9. **The tolerance.** Boxes 3 to 5 can be rounded to the cent, so amounts agree within a cent a share and $1. A W-2 amount over the forms' agrees within 1% too: an employer can use prices with more decimals, and the wages stay as the W-2 has them. An answer of 0 has no tolerance.
10. **"None were sold" beside a sale on file** is asked again when a sale no answer names was bought at the box 5 price, on the box 2 date, or within a month after it or on no stated date (box 1a then names the company). A sale after a stock split, or with the income in box 1e already, has another price a share and is not caught: a vesting on the same day looks the same.
