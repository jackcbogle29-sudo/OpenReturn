# Job 31: what is different for a Texan (findings only)

**Marker line:** `Queue job: 31`. **Branch:** `codex-job-31`, from the maintainer's current `main`. **Waits for:** nothing.

**Owns:** `docs/texas.md`, a new file. Nothing else changes.

**Which computer:** one whose network reaches irs.gov, statutes.capitol.texas.gov and comptroller.texas.gov. Try the three first. A Linux cloud machine may be refused; the Windows computer probably isn't. If neither gets through, write what the library covers, list the rest as unread, and say so in the pull request.

## Goal

The maintainer wants OpenReturn to prepare a Texan's return. Today everything assumes a full-year Californian. Before anyone builds, he wants one document that says what is different, proves it from official text, and says how each text can be obtained.

**The specification is [issue #1227](https://github.com/captaincole/OpenReturn/issues/1227), part 1.** Read all of it. This file only adds to it. Parts 2 and 3 are later jobs.

## Success

1. **It answers his four questions,** in the shape of `docs/california-law-sources.md`: what a tier 1 person files, what an expanded person files, what makes Texas unique, and where the rules are written.
2. **All 43 forms marked `tier1`** in `engine/scripts/formLists/federal-2025.json` have a row: same as today, different in Texas (how), or not relevant. A script counts them against the list. "Same" is a claim too: it means you looked for a state rule in it.
3. **Each expanded case he names** has the forms, what Texas changes, and whether the engine does it today, asks for it, or stops. Check that in the code or by a run, and name the file.
4. **Each of his five "known starting points" has a verdict:** right, right with a limit, or wrong, with the text. He says himself that they are unverified.
5. **It says what matters.** Order the differences by dollars for the tier 1 person, with one small worked example where the size is not obvious.
6. **It ends in work.** What we support, what is a named gap, and the pull requests to build next, one idea each, in order, with what each waits for.
7. **The next state can reuse it.** Keep what is true of any state with no income tax apart from what is only Texas.

About 2,500 words at most, tables included. A maintainer reads it in ten minutes.

## How to prove a rule

- **The rule's own text, read by you, for tax year 2025.** Order: statute, regulation, then IRS or Comptroller instructions and publications. A law firm, a blog, a search snippet or a tax program can point to a text. None of them proves one.
- **Every claim carries one of the California page's marks:** Read, Inferred, Not checked. Most need Read.
- **Each Read claim has** a short exact quote, the section or page, a direct link, and the block id if it is in our library. Copy a quote, never retype it. A script checks that every quote is in the text it cites.
- **Each source has a row:** publisher, link, format (PDF, web page, bulk file), date or release, licence in the publisher's own words with a link, sha256 of the file if there is one, whether the library holds it, and whether a program could fetch it.
- **A source you can't reach:** don't go round the block, and don't use a copy in its place without saying so. Write the address, the date, what happened, and which claims stay "Not checked" for it. That is a finding, not a failure.
- **Two official texts that disagree:** both quotes, your choice, and which way the error goes in dollars.
- **2025 changed several amounts,** some of them during the year. Give the date each figure took effect.

## Start

- The library: `npm run corpus -- fetch` and `npm run corpus -- law fetch`, then `search`, `read` and `cite` (the `corpus` skill). It holds Publication 555, the Schedule A instructions, Form 8958, Publication 225, and the federal statute and regulations.
- `engine/src/federal/8958/QUESTIONS.md` and `lines.ts` (they know the Texas rule on separate property already), `engine/src/federal/schedule-a/` (line 5a), `engine/src/federal/schedule-h/`, `cade/src/mastra/agents/cade.instructions.ts` (the California assumptions), `canon/src/jurisdiction.ts`, and our open pull request #1219.
- Texas: the Constitution, the Family Code, the Tax Code and the Property Code at the Legislature's statutes site; the Comptroller; Title 34 of the Administrative Code.

## Leads, all unchecked

These come from general knowledge, not from a text. Prove each one, correct it, or drop it with a word on why. Where one is wrong, the document says what is right.

- **The sales tax choice may be worth nothing to the tier 1 person.** The 2025 cap on state and local taxes is about $40,000 and shrinks above about $500,000 of income. A big property tax bill may fill it alone. Say when line 5a changes the tax, and when not. If the optional tables stop near $300,000 of income, that matters too.
- **Mineral royalties may be the exception** to "income from separate property is community income". Texas courts treat a royalty on separate land as payment for the land itself, and delay rentals otherwise. If so, the engine's one rule for line 8 is wrong for a Texan's royalties. Spouses can also agree in writing that such income is separate, and a gift between them can carry its income.
- **Informal marriage.** Texas recognises it, so a couple with no licence may be married on the federal return.
- **California reaches back.** Shares that vested over California work days, and deferred pay, on Form 540NR; and how community property splits that income when both spouses now live in Texas.
- **Property tax.** Bills come in October and are due by January 31, so one calendar year can hold two payments or none. A 2025 homestead change may have cut bills or sent refunds. Some charges on a bill are assessments for an improvement district, which may not be deductible. Mineral interests are taxed too.
- **Schedule H.** The federal unemployment credit depends on the state. California lost part of it lately; Texas may not have.
- **Disaster dates.** Parts of Texas had federal disaster declarations in 2025, which move IRS deadlines and open a casualty loss.
- **Smaller:** a state refund on Schedule 1, the state tax part of Form 8960, prior-year state tax on Form 2210, bond interest that California taxes, where to mail Form 1040, and California payroll items on a W-2.
- **Franchise tax.** Say who owes a report, what is due below the threshold, and where an owner's share would show on Schedule C or E, then stop: the reports are out of scope.

## Out of scope

Engine code, Cade, sidecars, new library files, made-up taxpayers, entity returns, other states' own rules, tax advice. If you find a fault in the engine, put it in the pull request as a note with the case that shows it.

**Public document.** No real person, address, account or appraisal record in it, in a commit or in the pull request. Name nobody who asked for this work. Examples use round, made-up amounts.

## Hand-in

A pull request on this fork, not a draft. In it: the four answers in a few lines, the count of claims by mark, the script results (forms counted, quotes found), every source you couldn't reach, the three claims you are least sure of, and the marker line. The engine tests don't apply; say so. Run `npm run lint` only if you added a script, and don't commit the scripts.

**Enough:** 1 to 7. A checker then takes every quote and link back to its source and tries to prove it wrong.
