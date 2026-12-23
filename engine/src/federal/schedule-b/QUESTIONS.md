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
