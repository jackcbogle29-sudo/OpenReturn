# Pull request #47, which state laws are in the Reference Library: round 1

Reviewed at `a048d6e55`, branch `codex-job-43`. Push the fix to that branch.

**Close with:** `Review answered: pr-47 round 1`

Both tables of the job hold, run through the view models with real small law files and Texas from job 42 as the third state. Saved choices survive the way from main's build to this one and back. No kernel command opens a file for an unknown name. The WebView2 fix is right: an effect must not return what `scrollIntoView` returns. Keep it, as its own commit.

1. **Looking at the law tab hides the California forms.** Nothing saved, both law files here. Open Forms and publications: "Federal and California" is picked, and the W-2 instructions and the Form 540 booklet are listed. Open The law. Go back to Forms and publications.
   - Now "Federal" is picked, the Form 540 booklet is gone, and typing "540" finds nothing. A text search there reads IRS documents only. On main 4079b3d58 the list is unchanged.
   - With federal law switched off, the same walk leaves "California" picked, and the IRS documents are gone.
   - Typing, searching or opening a book on the law tab does the same.

   The job says that people who never touch the list see what they see today.
   **Success:** the filter of the forms tab changes only when the person presses it, or presses a state on the law tab, as on main. A test walks forms, law, forms, once with only looking and once after a search on the law tab, and still finds both documents.

2. **The command for a file that can't be read does nothing.** With an empty or cut-off `ca.db` in a development run, the row says "This file can't be read. Run `npm run corpus -- law fetch --jurisdiction CA`". Run on an empty `ca.db`, that command answers "exists with a different sha — leaving it alone … Use --force" and changes nothing.
   **Success:** the command shown for such a file replaces it. A missing file keeps today's command.

3. **Four pictures would stay in the repository for good.** `static/screenshots/library-choices/` holds 1.3 MB, and no file there links to it. The rest of `static/screenshots` is made by `npm run pictures`.
   **Success:** the pull request adds no picture file. The description keeps its links, which point at a commit.

**The base:** the branch still stands on `main` at `454d830da`. Merge the maintainer's current `main`, and move `codex-base-43` forward to that same `main`, so that the pull request shows only its own changes. His new `CONTRIBUTING.md` and the two review skills come with it.

**Before the marker line goes in:** the self-review and the description in the maintainer's new form, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
