# S corporation health plan in the desktop app

**could not be tried** on the first host. Windows verification is in progress. No window readings yet.

## Windows follow-up

On December 26, 2026 I confirmed the same two revisions in fresh, detached checkouts on a Windows x64 desktop. Both have the same Rust app sources (`desktop/src-tauri` tree `b6552141929b5f35efafad2ab6ee7a1b66ebe5ed`) and Vite resolver (`desktop/cadeBundle.ts` blob `0d79b292213df8ee2eac29540e02fcab5a4da042`). Rust and Cargo 1.101.0, Visual Studio 2022 C++ tools, Windows SDK 10.0.26100.0 and Node.js 24.12.0 are available. The desktop was closed and ports 1420 and 4445 were free. I started an offline Cargo build and pristine frontend checks in isolated temporary directories.

## Earlier Linux attempt

- December 26, 2026, on a cloud Linux computer running Debian 13 (x86_64), Node.js 24.24.0 and npm 11.21.3.
- Before · `main` at `d8d60ed365797d32fc52abb577d435bee2514000`
- After · `s-corp-health-plan-and-qbi` at `6d0540a78fadd74912cd6de7939f8d49f0f99ffa`
- No product edits, local patches, system installs, model calls or keys. The desktop launcher was identical on both commits.

## Launch attempts

1. I verified each detached checkout with `git rev-parse HEAD` and checked for tracked changes. I tried one checkout at a time. Ports 1420 and 4445 had no listeners before or after either attempt.
2. I gave each run a fresh home and temporary directory, set `OPENRETURN_KEYCHAIN=off` and pointed `OPENRETURN_DESKTOP_DATA_DIR` at its own empty `$TMPDIR/openreturn-sandbox`. I checked that this matched the launcher’s directory. Both directories stayed empty.
3. I ran `npm run sandbox` from each repository root. Both runs exited 1 with the same message.

   ```text
   The Rust build failed, so the sandbox did not start.
   ```

4. I ran the launcher’s build command, `cargo build`, from each `desktop/src-tauri` directory in the same isolated environment. Both attempts exited 127.

   ```text
   env: ‘cargo’: No such file or directory
   ```

Cargo and the Rust compiler were unavailable. The launcher builds the native app before starting the page server. No page loaded from either checkout and there was no window to photograph.

## What remains to check

Use the unmodified synthetic `gareth` return for the control. For the plan case, change Kore Springs Stables’ W-2 box 1 from $90,000 to $96,000 and add the $6,000 plan linked to that W-2. These are the branch’s `w2()` and `plan()` inputs in `engine/tests/unit/federal/7206/sCorporationQbi.test.ts`.

The expected values come from the job instructions. “Blank” describes the expected old form. No screen readings were possible.

| Screen or Form 1040 line | Expected on main | Expected on branch | Seen on main | Seen on branch |
| --- | --- | --- | --- | --- |
| Summary without plan | $9,522 tax, $278 refund | $9,522 tax, $278 refund | Unobserved | Unobserved |
| Summary and outstanding questions with plan | Check whether it says ready despite blank lines | Record status and any questions | Unobserved | Unobserved |
| 13a · Qualified business income deduction | Blank | $5,400 | Unobserved | Unobserved |
| 15 · Taxable income | Blank | $84,500 | Unobserved | Unobserved |
| 24 · Total tax | Blank | $9,666 | Unobserved | Unobserved |
| 35a · Refund | Blank | $134 | Unobserved | Unobserved |

## Linux limitations

Use a desktop with the project’s Rust and Tauri prerequisites, or have its operator prepare this computer. Here, `pkg-config` could not find the GTK 3 or WebKitGTK 4.1 development packages. There was no active display and no Xvfb. The Linux setup in `.github/workflows/gates.yml` lists the native build dependencies and virtual display used by the project.

## Verified

I tried the desktop launcher on main and the health plan branch. Both stopped before opening a window because Cargo was unavailable. I could not verify the summary, outstanding questions or Form 1040 amounts in the app.
