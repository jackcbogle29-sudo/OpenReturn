# Schedule B (Form 1040): open questions

Each item gives the text, what the engine does, and whether it can change a dollar amount. The decision between two conflicting texts is in `DECISIONS.md`.

## Should we do this now

### 1. One OID Adjustment row for bonds that go both ways

- Text: Pub. 1212 (Rev. December 2025), "Showing an OID adjustment", has two cases. Less OID than printed: subtract an "OID Adjustment" below the subtotal. More OID than printed: add one. It does not say what to print when one bond needs less and another more. Pub. 1212 is not in the corpus.
- Done: one row with the net of all bonds, printed with no sign, as the publication shows both cases. Line 2 is right either way.
- Changes dollars: no.

### 2. Nominee and accrued interest (not done)

- Text: "Below this subtotal, enter “Nominee Distribution” and show the total interest you received as a nominee" and the same for "Accrued Interest" (`irs-1040sb-inst-2025::sec::line-1::b02`, `::b03`).
- Not done, for Form 1099-INT or Form 1099-OID: no fact holds the amount, and California needs the part of it that is Treasury interest (Schedule CA line 2 column B). Cade tells the user that the return shows too much interest.
- Changes dollars: yes. Line 2 is too high by the amount.

### 3. A market discount on a Treasury bond (Form 1099-INT box 10, Form 1099-OID box 5)

- Text: federal line 1 takes "any accrued market discount that is includible in income" (`irs-1040sb-inst-2025::sec::line-1::b01`). California exempts "the interest you received from ... U.S. Treasury bills, notes, and bonds" (`ca-540-sched-ca-inst-2025::sec::line-2-taxable-interest::b01`); no text found says whether the discount counts as that interest.
- Done: California taxes it, for both forms.
- Changes dollars: yes, for a Treasury bond bought below its price with the section 1278(b) election.

### 4. Which interest of a broker account belongs to the inflation-protected bond

- Text: a deflation adjustment "reduces the amount of interest otherwise includible in income by a holder with respect to the debt instrument" (`cfr-26-2025::sec::s1.1275-7::f-1-i`), so only that bond's interest; the rest is an ordinary loss, limited by the interest of earlier years. Bond premium above the bond's stated interest is treated the same way (`cfr-26-2025::sec::s1.171-3::b`).
- Problem: Form 1099-INT box 3 is one amount for the account. It can hold the bond's interest and the interest of Treasury bills, and no box tells them apart.
- Done: what the account's bonds take off box 3 counts together and may not be more than box 3 (`losesMoreThanInterest` in `engine/src/incomeForForms.ts`, `overTreasuryInterest` in `bondPremium.ts`). A bond with a box 2 of its own is compared with that box alone.
- Changes dollars: yes, but rarely and little. With box 3 of $2,000 from bills and a negative box 8 of $54 on a bond that paid no interest in the year (a holding of a few weeks), line 2 is $1,946; the $54 may belong in the loss limit instead.

### 5. Premium on an inflation-indexed bond that is not a Treasury bond

- Text: `cfr-26-2025::sec::s1.171-3::b` covers every inflation-indexed debt instrument, so the premium above the stated interest reduces the OID of a corporate bond of this kind too.
- Done: only for Treasury bonds. No box says that a bond with a box 1 follows inflation, so its premium above box 2 is a gap (`overInterest` in `bondPremium.ts`), never a wrong amount.
- Changes dollars: no. The return waits for a CPA.
