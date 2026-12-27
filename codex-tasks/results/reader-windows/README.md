# Local document reading on Windows

**Works in the app.** All six checks passed on December 26, 2026, on a Windows 11 Home laptop (build 26300). The WebView2 process launched by OpenReturn reported **159.0.4402.78**. With local reading on, all four model requests for the two synthetic files carried text and tokens. None contained a file, a picture or a private value detected by the checks below.

## What the window showed

| Check | Main | Reader branch |
| --- | --- | --- |
| 1. Empty data folder | Outside the comparison | Settings → Your Documents showed **Read documents on this computer** unchecked. The saved value was false. |
| 2. Off, new return, `fw2.pdf` | [One page](main-off.png) and no local-reading notice | [Same result](reader-off.png). Each sent one identical 918 × 1188 PNG, 97,747 bytes, in one request. Neither sent the original PDF. |
| 3. On, second new return, `fw2.pdf` | — | [Cade](reader-pdf.png) said “Recorded …3826, turn 1.” The request contained `148,500.`, `22,847.` and `[SSN-1]`. The ledger stored the original synthetic SSN, 148500 wages and 22847 withheld. |
| 4. On, same return, `photo.jpg` | — | [Cade](reader-photo.png) said “Recorded …3826, turn 2.” Same fields, token and ledger values. From Send, 6.46 seconds to the first request and 6.98 seconds to the visible reply. |
| 5. On, `fw2.pdf` on each other screen | — | [Documents](documents.png) showed “Could not analyze.” [Analyze a Return](analyze.png) also refused. Both explained “because it sends the model the file itself” and suggested manual entry or giving Cade a supporting document in a return. Zero requests from either screen. |
| 6. Close and reopen | — | A new app process using the same data folder showed both returns and the checkbox still checked. The saved value was true. |

The two Settings captures showed a local account path, so they are omitted. The six linked pictures are original app-window captures reviewed before publication.

## How this was checked

- Main `ab6820b9b11b2b5ed22c93f782d134cd6b5f8cb2` ran only the off comparison. Its debug kernel matched the source tree at that commit. The only development server belonged to this checkout. The window loaded its `/src/main.tsx`.
- [Fork PR #29](https://github.com/jackcbogle29-sudo/OpenReturn/pull/29) ran at `c7cfce9d67fc0f3dd272406398907b9844c4d003`. Both detached checkouts used only the local `desktop/cadeBundle.ts` from `desktop-build-on-windows` at `5bd45f4d1b200c3dc66440d90a2529aa711c3dcc`. The workaround is absent from the result branch.
- Built the reader page with `OPENRETURN_E2E_PACKAGED=1`, then its own locked Rust debug build with `tauri/custom-protocol`. No development server was listening. The real window loaded `http://tauri.localhost/` and the built `index-BpUyMzg1.js`. The page response’s Content-Security-Policy included `wasm-unsafe-eval`. After the checks the ordinary page build passed with the test flag off.
- Ran one app at a time through its WebDriver in the connected Windows session. The console reported locked. No unlock or desktop input was needed. Each side started with its own empty data and WebView2 folders, keychain off and no model keys. An initial harness check expected an absent setting. First-run setup writes false, so the check was corrected before submitting any file and the reader run started in a fresh folder.
- Used the app’s first-run skip, Home → Start a 2025 return, Settings checkbox and file inputs. A separate driver reused the attachment, scripted reply and stored-number checks from `desktop/e2e/specs/readHere.e2e.ts`. It supplied the reader branch’s `cade/tests/fixtures/halvorsen_ng_2024/pdfs/fw2.pdf` and `pictures/photo.jpg` through file-input change events. The provider settings pointed to a loopback server. The off reply acknowledged a PNG. With reading on, the script requested `record-tax-facts` using the token and then echoed it.
- Inspected the full request bodies in memory, including each tool follow-up. Both new user messages independently contained the two amounts and the SSN token, so the earlier PDF could not satisfy the photo check. Compared against the original bytes, file and image signatures, fixture names, address components, employer identifiers, SSN and all 15 values in the filing’s token vault, including JSON escapes. Each turn added one exact original SSN and one matching wage entry to the filing’s ledger database. Chat showed only the last four SSN digits.

This checks what reached the scripted endpoint for these fixtures. It does not measure all network traffic, other documents, a live model, the Windows file picker or tax calculations. The packet, damaged pages, other fixtures and general test suites were outside this job.

## Verified

In the built Windows app, the W-2 PDF and photo reached the scripted model as text with tokens, and the ledger recovered the synthetic SSN while chat showed only its last four digits. Documents and Analyze a Return refused without a request, and the switch stayed on after restart. With the switch off, main and the branch sent identical page images.
