# Document reader in the built Windows app · #1207

**Works in the app.** All 11 checks passed on December 27, 2026. With local reading on, none of the eight requests to the scripted model contained a file, picture or private value we checked. A failed read stopped startup. A failed save showed a warning and kept local reading on in that window. After restart the last successful save applied.

## What the window showed

| Check | Before | After | Window |
| --- | --- | --- | --- |
| A1 · First start | Empty reader data folder | Settings → Your Documents showed “Read documents on this computer” unchecked. The saved value was false. | [Default](default.png) |
| A2 · Off, new return, `fw2.pdf` | Main sent one PNG page. | The branch sent the identical 918 × 1188 PNG, 97,747 bytes. Neither showed a local-reading notice. The page contains the synthetic W-2 details. | [Main](main.png) · [Branch](off.png) |
| A3 · On, second new return | The same PDF previously sent a page. | Text included 148,500, 22,847 and `[SSN-1]`. The ledger received the exact original number and wage entry. Chat displayed only …3826. First request at 1.13 s, reply at 1.72 s. | [PDF](pdf.png) |
| A4 · On, `photo.jpg` | One recorded turn in that return | The photo's own message had both amounts and the token. One more matching number and wage entry in the ledger, masked reply again. First request at 7.35 s, reply at 7.90 s. | [Photo](photo.png) |
| A5 · On, other screens | Offered `fw2.pdf` to each | Both screens refused because they would send the file itself. Both suggested typing the figures or giving Cade a document in a return. Zero requests. | [Documents](documents.png) · [Analyze a Return](analyze.png) |
| A6 · Restart | Saved on | Reopened the same folder. Settings still showed on. | [Reopened](restored.png) |
| B1 · Change theme and restart | Switched off and back on, then chose Light. | Before opening Settings, attached the PDF in a new return. Light theme, both amounts, token, restored ledger entry and masked reply. Settings then showed on. | [First attachment](theme.png) · [Switch](switch.png) |
| B2 · Save off and restart | Switched from on to off. | Reopened with the switch unchecked and stored false. | [Off](disabled.png) |
| B3 · Fail the settings read | Saved on. Renamed the settings column in a closed copy. | “Could not open the local database” with “no such column: value”. No navigation or return screens opened. Zero requests. | [Startup](failed-read.png) |
| B4 · Repair the same copy | Restored the column name. | Ordinary screens opened. Settings showed on again. | [Recovered](repair.png) |
| B5 · Refuse writes, then restart | Saved off. Blocked writes in a copy and turned the switch on. | “The settings were not saved: Synthetic settings write refused”. The switch was checked while the database still said false. The next PDF sent text and a token, restored the ledger entry and showed a masked reply. Restart showed off. | [Warning](warning.png) · [PDF](protected.png) · [Restart](last-save.png) |

## How to repeat it

- Windows laptop, Windows 11 Home build 26300, WebView2 159.0.4402.78. Main `5ae08f8c7882c87694b9f7a51562a2d9870d8e41` for the off comparison. Reader `ddbaa7de28dbab9274c3f3ef62336db423e807f4` for all rows.
- Merged the Windows build fix `5bd45f4d1b200c3dc66440d90a2529aa711c3dcc` locally into each clean checkout. Fresh root and desktop installs on each side. Built each page with the packaged test flag and each native kernel with Tauri's custom protocol. No build changes in this report.
- Drove the real Tauri window with WebDriver, one at a time, with separate empty app data and WebView profiles. Checked the source parents, executable hashes, embedded origin and entry scripts against each build (`index-qiydGwXs.js` on main, `index-CWLna94i.js` on the reader). No dev server. Only the reader page's security policy included `wasm-unsafe-eval`.
- Used the repository's synthetic `halvorsen_ng_2024` files and adapted the attachment and scripted response helpers from `readHere.e2e.ts`. Set Cade's custom provider in the sandbox database to a loopback stand-in and reloaded. Used the window's return, Settings and file controls. Compared the decoded off images by SHA-256.
- For each local turn, checked the latest user message separately from history. Inspected the entire request and tool follow-up for files, images, W-2 names, addresses, employer and employee numbers and the 15 stored private values. Checked new ledger entries against the fixture and read the visible chat. Times run from attachment to receipt and visible reply.
- Copied closed sandbox data for the settings cases. Renamed `desktop_settings.value` to `unreadable`, then back. On a separate saved-off copy, used SQLite triggers to refuse inserts, updates and deletes on that table.

These observations cover two synthetic files and the requests received by the stand-in. No live model, credential, real return or normal app data. The system file picker, other inputs, long packets, damaged pages and test suites were outside this check.

## Verified

In the built Windows app, the PDF and photo sent text and stand-ins with local reading on, and the ledger recovered the original number while chat showed only the last four digits. An unreadable settings table stopped startup without a request. A refused save showed a warning and protected the next attachment in that window, then restart used the last saved setting.
