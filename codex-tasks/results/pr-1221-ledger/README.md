# California bond interest entered in Ledger

**Works in the app.** The return accepted a plain number, including zero. The saved row shows both the amount entered and the $20,000 bond total as JSON.

| Entry | Still Needed | California Summary | Form 540 line 17 | Line 64 |
| --- | --- | --- | ---: | ---: |
| No answer | 4, including the bond amount | Refund and tax shown as dashes | Absent | Absent |
| `20000` | 3, bond question gone | $31,712 owed | 470,000 | 35,220 |
| `0` | 3, bond question gone | $29,852 owed | 450,000 | 33,360 |

All three rows matched. Summary stayed **In progress**. The remaining questions asked for both occupations and a phone number. California withholding was $3,520 in each case. The $1,860 difference in tax agrees with $20,000 × 9.3%.

## What the window showed

- [Initial questions](initial-needs.png) included `ca_540.schedule_ca.addition.2b`. Neither requested line appeared among the 34 populated Form 540 lines.
- [Ledger with the full amount](all-ledger.png) showed `{"amount":20000,"taxExemptInterest":20000}`. [Still Needed](all-needs.png) dropped to three. [Summary](all.png) and [Form 540](all-tax.png) agreed on the tax.
- [Ledger with zero](zero-ledger.png) showed `{"amount":0,"taxExemptInterest":20000}`. [Summary](zero.png) and [Form 540](zero-tax.png) treated zero as an answer.

## How I checked

Windows 11 Home x64, build 26300, December 26, 2026. I ran the native Tauri debug app from `ca-tax-exempt-interest-asked` at `19e67a6899abcf59a2527baa5d7615a588365c2b` after rebuilding its Rust side offline. The comparison revision is `d8d60ed365797d32fc52abb577d435bee2514000`. Job 25 calls for the three branch states only. I did not rerun main, which never asks this question. [The prior run](https://github.com/jackcbogle29-sudo/OpenReturn/pull/26) at `3c69c5d99` showed the question persisting after a plain entry.

I used the documented local Windows path normalization in `desktop/cadeBundle.ts` for resolved paths, importers and replacement lookups. It stays outside this report. I checked the worktree revision, started Vite there on the unused strict port 1420, verified both the server and app process IDs against the listeners, and confirmed the WebView reported Tauri at `http://localhost:1420`. The run used a new data directory and WebView profile with keychain off. I closed those two processes and verified both ports were clear.

I skipped model setup. Using the app's FilingStore, I loaded and read back two fresh synthetic copies of `tcb-ca-006`, each with one $450,000 W-2, $20,000 in 1099-INT box 8 and Schedule CA enabled. Neither had a bond answer. In the window, WebDriver opened **Ledger → Add Fact**, replaced `identity` with `state_local_tax`, entered the key and plain amount, and saved the fact. I checked the filtered Ledger row, Summary, Still Needed and Forms & PDFs → Line Values. No model, PDF export, installer or other scenarios were tested.

## Verified

On Windows, entering either 20000 or 0 in Ledger cleared the bond question. Form 540 showed income of $470,000 and tax of $35,220 for the full amount, and income of $450,000 and tax of $33,360 for zero. The ledger row displayed both the answer and the original bond total.
