# Pull request #5, reading documents in the desktop app: round 1

Reviewed at `af1a9a415`, branch `reader-in-desktop-app`. Push the fix to that branch.

**Close with:** `Review answered: pr-5 round 1`

It works in the real window. On Linux (WebKitGTK 2.52.6) all 8 checks of `readHere.e2e.ts` pass, in the dev window and in the packaged app under its own CSP. The longest pause on 40 pages was 217 ms and 193 ms. In the packaged app I also sent the 22 made-up Halvorsen files: 20 were read, `blurry-photo.jpg` and `fax.png` were refused, and no request held a file or a value of the vault. Put this in the description in place of "No window result on this head". macOS and Windows stay not run.

Four small things are left.

1. **Ask can send a value that the reader already found.** `askTurn/index.ts` looks up `valuesOfUser("local")`. Each return's vault belongs to `local-<id>`, so the lookup is always empty, and the last check has nothing to compare. After a W-2 of Haruki Tanizawa at Quillstone, the question "Can Haruki Tanizawa deduct a uniform that Quillstone requires? Is 4455667788 a problem?" goes out as typed, twice. In the return's chat all three become tokens. `AGENTS.md` admits this for names in one place and says the opposite in another. The Settings text doesn't mention Ask.
   **Success:** in the app, Ask hides what the vault of any of the person's own returns holds, and the last check sees those values. Both places in `AGENTS.md` say the same. A server is unchanged.

2. **Amounts vanish from Cade's answers.** The tokens are replaced after the Markdown is read, and `[ORG-1]: $148,500.00` is a link definition there. In the window, `- [ORG-1]: $148,500.00` is an empty bullet, and on a line of its own it is gone. `- [ORG-1]: wages $148,500` is fine. Lists of employers with amounts are what Cade writes most.
   **Success:** a token is always shown as text, in a list, at the start of a line and before a colon, and a value still makes no Markdown and gets into no link's address.

3. **A review that is already running goes on with the real values.** The decision and facts are covered once, when the review starts. Turned on during a review, the setting reads as on, and the next two judge calls still held the SSN. Ask has the same shape.
   **Success:** after the setting is turned on, no later judge call of a running review or question goes out uncovered. It is covered or it stops, as `filedReturn.ts` does.

4. **The packaged check can't run as handed in.** `main.tsx` loads the test plugin in a dev run only. In a packaged page every step of the test waits 10 seconds for it, and the run fails with "The first-run screen did not close". I got my result with the plugin built into the page.
   **Success:** one documented command runs the packaged check, and a normal build still holds no test plugin. If that takes more than a few lines, take `OPENRETURN_E2E_PACKAGED` out instead and say so.

**Accepted:** with the setting off, two things differ from `main`: the text of the prior-year skill, which is right for the app as it is now, and the refusal of an SSN that is given as a number. Name both in the description.
