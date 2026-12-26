# What remains after deleting a return

**Works in the app.** A database refusal left the branch's test document intact. A Windows file lock left an empty return and a message explaining how to finish. The second return, Maple, stayed visible with its original rows and file contents throughout.

| Deleting Oak | Main | Branch |
| --- | --- | --- |
| Normal | Home showed Maple alone. No Oak rows or folder remained. | Same. |
| Database refused | “Synthetic refusal for Oak” appeared. Both returns stayed listed. Oak still had three answers and a document row, but its entire folder was gone. | Same error and rows. The original file was still in the folder with its contents intact. |
| Database restored, retry | Only Maple remained. No Oak rows or files. | Same. |
| File held open | Windows error 32. Oak stayed listed with three answers and one document row. Its sole file, the locked note under uploads, remained intact. | The window returned to Home with the retry message below. Oak stayed listed. Only the filing and owner membership remained among the filing rows. The locked note was still there. |
| Lock released, retry | Only Maple remained. No Oak rows or folder. | Same. |

The branch said “Its answers and conversations are deleted, but not all of its files. Press ‘Delete this return’ again to finish.” The Windows error followed. I dismissed the error while the file was still locked and opened Summary, Talk to Cade, Deductions, Forms & PDFs and Ledger. I saw none of Oak's old values on the branch. Ledger showed zero facts and zero documents. Main still showed the three facts and listed the document.

## Window evidence

- [Start with two returns](before.png). After ordinary deletion on [main](normal-main.png) and [the branch](normal-branch.png).
- Database refusal on [main](db-main.png) and [the branch](db-branch.png), then [branch retry](db-retry.png). The missing file on main was visible on disk only.
- File lock on [main](locked-main.png) and [the branch](locked-branch.png). Compare the [main Ledger](ledger-main.png) with the [empty branch Ledger](ledger-branch.png) and [document list](documents.png).
- After releasing the lock and retrying on [main](retry-main.png) and [the branch](retry-branch.png).

## How I checked

December 26, 2026 on Windows 11 Home build 26300. I compared main at `f93a302f32b55ca0f3bdb6b38effee4797a9df02` with `fix-delete-filing-order` at `edc53e916ff7777abbc121ef296e22bf99198d81`. The check used separate worktrees with their own dependencies. The only local source difference on each side was the Windows path fix from `5bd45f4d1` in `desktop/cadeBundle.ts`. It stays outside the report.

I checked each revision and the matching Rust tree before opening the native debug app. Only one window ran at a time. Vite started in the selected checkout on an unused strict port 1420. I verified the Vite and app processes owned ports 1420 and 4445, confirmed Tauri at `http://localhost:1420` in the WebView, and checked both ports were free after each run. Each launch used a new data directory and WebView profile with the keychain disabled. I skipped model setup and used no keys.

I started a fresh app profile for each of the three conditions on each build. I used the app's filing store to make Oak and Maple, each with three made-up answers and one distinct text upload. With Oak open in Ledger, I used WebDriver to press its sidebar delete button and confirm **Delete this return**. After a failure I dismissed the dialog and inspected the return before clearing the condition and repeating those clicks.

Both failures came from outside the app, confined to each disposable profile. A temporary SQLite trigger refused deletion of Oak's fact rows. I removed the trigger before retrying. In the other case a separate Windows process held Oak's upload open with read sharing only, then closed the handle before the retry. At baseline and after each attempt I checked the sidebar, the filing record and tables with a filing ID in the app database, and both filing folders and file contents. I compared Maple with its original data each time.

All requested cases matched. I checked a single upload per return. I did not seed conversations or test multiple-file cleanup or unrelated changes in #1218.

## Verified

I deleted a synthetic return in the Windows app, then tried fresh copies with a database refusal and a locked upload. On the branch a refused delete preserved the file, and a locked upload left an empty return with instructions to retry. Both retries finished, and the other return kept its answers and file throughout.
