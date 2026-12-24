# Task for Codex: try to break six tax fixes

## Goal

Six fixes for wrong or missing tax results are written, each on its own branch of `jackcbogle29-sudo/openreturn`. Nobody but their authors has checked them. Find out whether each is right, and make it right where it is not, so that it could go to the maintainer with no wrong number behind it.

Try to break each fix, not to confirm it. Work the rule out from the official text before you read the fix's reasoning, comments or tests. A wrong amount on a return is the worst result, and a silent one is worse than a question too many.

## Success

For each fix, all of these hold:

1. The rule is stated in your words with the official text quoted, and it matches the code, or the code was changed to match it.
2. Expected amounts were worked out by hand from the form and its instructions before the engine ran, for the ordinary case, the edges of the rule, and cases the author did not think of.
3. Every fault you found has a test that failed before your change and passes after it. A fault you can't fix is written down with the facts that show it.
4. People the fix is not about get the same return and the same questions as before.
5. All sample returns, the engine and Cade unit tests, the integration tests, the required-inputs check, the filled PDFs, typecheck, lint and format were run. What did not run is named.
6. A pull request on this fork gives a verdict: right, right after changes, or wrong.

## The six fixes

Each claim is the author's. Treat it as something to test.

| Branch and commit | What it claims | Official text to start from |
| --- | --- | --- |
| `renters-credit-question` `9e59aeca8` | Cade asks about rent when a finished California return is within the income limit, has tax left and has no answer on rent. A yes can give the $60 or $120 credit. | Form 540 instructions, line 46, and the renter's credit qualification record |
| `s-corp-owner-health-plan` `5912bea9e` | The health plan deduction of a more-than-2% S corporation shareholder (Form 7206 line 14) comes off the business income (QBI) of the K-1 whose EIN matches the plan's W-2. Before, the return stopped at Form 1040 line 13a. | 26 CFR 1.199A-3(b)(1)(vi); IRC 162(l); Form 7206, 8995 and 8995-A instructions |
| `schedule-a-whole-dollars` `597da65a0` | Schedule A amounts round to whole dollars where they enter, so the lines add up. Also Form 4952, FTB 3526, and Treasury interest on Schedule CA. | Form 1040 instructions, "Rounding Off to Whole Dollars"; Schedule A and its instructions |
| `student-credit` `d20bae92b` | Form 8863 counts only students who are the filer, the spouse or a claimed dependent. For anyone else the return asks, and a no holds nothing up. | Form 8863 instructions, "Who Can Claim an Education Credit" |
| `care-costs` `bfa289778` | When care costs still hold the part that an employer's plan paid (Form 2441 lines 28 and 30 add up to more than line 16), the return asks again and gives no credit on that part. | Form 2441 instructions, lines 2 and 16, and Part III |
| `community-income` `22d219e98` | A separate filer, or a person divorced in the year, in a community property state is asked whether community income must be split. A yes files Form 8958. | Publication 555; Form 8958 and its instructions; the law of the state |

If a branch is at another commit than the one here, check what is there and name the commit.

## Where they sit

- `engine/` works out the forms. A form is a folder, `engine/src/federal/<form>` or `engine/src/state/ca/<form>`. It never guesses: a line it can't work out waits, and names the answers it needs.
- `cade/` is the AI that talks to the person. Its instructions, skills and tools are in `cade/src/mastra/`. It asks for what the engine waits for.
- `desktop/` is the only app. It runs both.
- `DECISIONS.md` in a form's folder records a choice between texts that conflict. `QUESTIONS.md` records what a form asks and leaves out.

| Fix | Mostly in |
| --- | --- |
| Renter's credit | Cade: `tools/core/caseState.ts`, the agent's instructions, the credit skill |
| Health plan | `federal/7206`, `federal/qbi` |
| Whole dollars | `federal/schedule-a`, `4952`, `6251`; `state/ca/3526`, `schedule-ca`, `schedule-p` |
| Student | `federal/8863`, Cade's Form 1098-T skill |
| Care costs | `federal/2441`; shared by every form: `engine/src/defineForm.ts` and `types.ts`; Cade's dependents skill |
| Community income | `federal/8958`, `federal/1040`; the payments of `state/ca/540`, `540nr` and `540-2ez`; a new Cade skill |

## What must not change

- The six branches themselves, `main`, and any branch with an open pull request. Work on new branches of your own.
- `AGENTS.md`, beyond what `care-costs` already adds, and the choices in a `DECISIONS.md`. If the text says a choice is wrong, say so in the pull request and leave the choice to a person.
- An expected value of a sample return, unless you worked out the new one by hand and give the reason. Never copy an engine amount into an expected value.
- What the engine does when it does not know: it asks or stops. No default that hides a missing answer.
- The scope. An error outside these six goes in the pull request as a note, not in the code.

## Rules for the work

- `AGENTS.md` holds the house rules. Follow it.
- One branch and one pull request for each fix. Start from the fix's branch, and open the pull request on `jackcbogle29-sudo/openreturn` with the fix's branch as its base, so it shows only your changes. **Never open, comment on or push to anything in `captaincole/OpenReturn`.**
- If a fix needs no change, the pull request holds the new tests that tried to break it.
- This repository is public. Use only made-up people and numbers that can't be real.
- Each pull request says what you checked, what you ran with counts, what you found, what you changed, and what you could not settle.

## Setup

Node 24 and, for the desktop app, Rust. `.github/workflows/gates.yml` lists the Linux packages the app needs.

```bash
git remote add upstream https://github.com/captaincole/OpenReturn.git && git fetch upstream main
npm run install:all
npm run corpus -- fetch          # the IRS and California texts, about 500 MB
npm run corpus -- law fetch      # the Code and the regulations, about 1 GB; the health plan needs it
npm run corpus -- search "<words>"
npm test                         # every sample return
npm run test:unit ; npm run test:integration ; npm run test:inputs ; npm run test:pdf
npm run typecheck ; npm run lint ; npm run format:check ; npm run decisions -- --check
npm --prefix desktop test ; npm --prefix desktop run e2e     # e2e on Linux needs xvfb-run
```

## Known already

**Confirmed**

- The fork's `main` is old (December 17). The maintainer's `main` was `0bf39baf7` when this was written. It deleted the web app.
- The six branches start from `a09f11e7a`, just before that. Each merges with `0bf39baf7` without a conflict.
- All six merge together, but for one conflict between the first and the last in `cade/tests/unit/mastra/skills/topicSkills.test.ts`. Nobody has run the tests with all six joined.
- `care-costs` changes how every form handles a waiting line, and adds a sentence on it to `AGENTS.md`. Of the six it can reach the most other forms.
- `community-income` changes the facts of five sample returns: `annoura`, `careane`, `carter`, `reanne` and `tcb-ca-007`. Its author's own text names only four: `careane` is missing there.
- GitHub runs the test workflow by itself only for pull requests into `main`. Yours have another base, so run the tests yourself.
- `npm test` takes about 90 seconds on 4 cores. The engine has about 1,000 unit test files, which take far longer: split them into parts.
- A linked `node_modules` makes `@openreturn/*` point at the other checkout, and the tests then run the wrong code. Give each worktree its own install.
- The maintainer decided that the engine itself never asks about rent (`schedule-p-2` in `engine/src/state/ca/schedule-p/DECISIONS.md`). That is why the first fix is in Cade.
- The texts on the health plan point two ways. The fix records its choice as `qbi-2` in `engine/src/federal/qbi/DECISIONS.md`. Test that choice hardest.

**Said by the authors, not confirmed**

- All sample returns pass on each branch.
- Not run by the authors: most of the engine's unit tests for the first three, the full required-inputs check for all six, the full filled-PDF run, and any talk with a real model.
- The rent question lives only in the chat, so a person who skips Cade never sees it.
- A W-2 whose EIN matches no K-1, such as a payroll company's, still leaves the health plan's return unfinished.
- Other forms still keep cents, among them Schedule P (540) lines 6 and 8 to 13l. They were left out on purpose.
- Form 8958 divides only pay. Other shared income leaves its line blank, with the reason.

**Guesses**

- A model may not ask what Cade's text tells it to ask. Only a run with a real model shows it, and that needs a key. Don't ask for one: name it as not run.
- The fixes may change each other's results on one return, such as a separate filer in California who rents and itemizes.
