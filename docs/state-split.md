# Where the federal return depends on a state

[2025 engine at `4563002f228c6dc98ae135cc335c93be9d71eac2`](https://github.com/jackcbogle29-sudo/OpenReturn/tree/4563002f228c6dc98ae135cc335c93be9d71eac2) · Findings for issue 1227 · 27 December 2026

**Read** marks source evidence, **run** a check on this snapshot and **inferred** a risk or recommendation.

## Decision requested

**Inferred.** Approve steps 1 and 2 first. Test the import boundary, then register California and Texas with no Texas forms. Require identical forms, amounts and questions for every existing return. Move individual rules, prompts and screens later.

**Run.** The 22 federal mentions of `state/ca/` are 14 notes, eight code comments and **zero imports**. **Read.** Forms 8889 and 8958 and Schedule A import California keys through shared facts. A state credit can change Schedule C profit. Schedule D builds a California warning.

**Run.** On `karldin`, removing a $1,500 California overpayment applied this year lowered federal Schedule A line 5a from **$146,320** to **$144,820**. Removing only the $10,000 California estimate total left **$146,320**. The general payment record already supplies it. **Inferred.** Adding both counts it twice.

Paths start at `engine/src/`. `F` or a form number points into `federal/`, `C` into `state/ca/`, `U` into `desktop/src/ui/`.

### The smallest useful profile

**Inferred.** Federal rules can query one shared registry by state code. Profiles contain data and form IDs. Only the form index loads implementations, avoiding circular imports. Keep answers, filing decisions and payments on the return. Neither a mailing address nor a California nonresident answer establishes Texas residency.

| What a caller needs | California, read in the engine | Texas, from [the findings at `03405fc19`](https://github.com/jackcbogle29-sudo/OpenReturn/blob/03405fc192eaf32fa1eac98d440bde0cfe191d2a/docs/texas.md) |
| --- | --- | --- |
| Name, income tax, forms | CA, California, yes. `C/index.ts:134,200,265` includes 540, 540 2EZ and 540NR. | TX, Texas. **Read** lines 25–29, Article VIII §24-a, “may not impose a tax on the net incomes of individuals”. **Inferred** no individual income tax, forms, withholding or estimates. |
| Community property for spouses | Yes, `8958/lines.ts:74–84`. | Yes. **Read** lines 35–43 and 156–160, Family Code §§3.001–3.002 and Form 8958. |
| Default for ordinary income from separate property | Owner's share, `8958/lines.ts:94–99,260–270`. | Generally shared. **Read** lines 39–55, 158–160, §3.102 and Publication 555. Distinguish gain, agreements, living apart and production royalties. |

**Read.** `8958/lines.ts:86–87` lists states for registered domestic partners (RDPs) separately. **Inferred.** Keep that list, federal rates, document labels and tax elections outside the profile.

### Questions for the maintainer (recommendations inferred)

1. **Where should skills live after the `cade/src/mastra/` rename?** Confirm placement first. Select a skill by confirmed residency.
2. **Where do federal lists belong?** Use complete, sourced tables with tests. Federal rules query them.
3. **Change `careane` now?** Defer per issue 1227. **Read.** `careane/facts.ts:143–148,304–310` shares an inherited-land royalty. The Texas findings distinguish production royalties (53, 160). Two-state questions belong to issue 1235.

## Suggested order

**Inferred.** Keep these steps separate. **Read.** The last column shows matching files in 27 open PRs on 27 December. A dash means none.

| Step | Files and result to preserve | Same files |
| --- | --- | --- |
| 1. A test alone | Extend `engine/tests/unit/boundary.test.ts:42–55`. Resolve imports, types, re-exports and dynamic imports. Fail if federal code or another state imports a state's implementation. States can still read federal results. | — |
| 2. Register one profile per state | `state/index.ts:9–13`, `C/index.ts:134,200,265`, `filingInfo.ts:16–29`, `registry.ts:9–15,45`. Add profiles under `state/ca/` and `state/tx/`. Replace the direct `CA_SPECS` type import with combined state specs. Keep federal first and all 62 California form IDs in order. | — |
| 3. Preserve old answers | One reader per PR in A. Preserve saved keys, both spouses' questions, line 5a and `facts/index.ts` exports. Then isolate `facts/kinds/section280E.ts`, retaining the result at `facts/kinds/business.ts:444`. | 1200 on the facts index and prior-year writer. 1219 on `F/8958/resolveInfo.ts`. 1204 on Schedule C bindings if edited. |
| 4. Separate state policy | Use profile defaults in `F/8958/lines.ts` and preserve federal tables. Move the home-sale stop, rental amount and header formatter in table B separately. Change only the wording of the `F/8829/deductionChoice.ts` warning. | 1219 on the 8958 resolver. 1200 on `baseFilingInfo.ts` and 1185, 1200, 1207 on `resolverInputs.ts` if moving the status reader. |
| 5. Select the state skill | Move the instructions and vehicle prompt in D to the selected skill. Keep the current scope and California questions. | 1185, 1203, 1204, 1207, 1219, 1225 touch the main instructions. |
| 6. Present the forms that file | First the worker and balance screens in table D. Then deductions. Separately, source Ask and Library labels from the available collections. Keep pending amounts distinct from zero. | 1204 on the worker, HomeView, ReturnInspector and MoneyStrip. 1201 on DeductionsStrip and engine deductions. 1231 on CommandPalette and useLibrarySearch. |

**Inferred.** Add tests with each step. Defer the no-return fix. **Read.** PR 1221 touches `C/540nr/mustFile.ts`.

## Evidence

### A. The three California-specific imports through shared facts

**Read.** All three import through `facts/index.ts:39,75,84`. Unit test paths start at `engine/tests/unit/`. **Run.** Samples cover the 333 cases in `engine/tests/scenarios/synthetic/`. Each omission used a fresh in-memory copy. **Inferred.** The last column is the failure to prevent.

| Federal reader and route (read) | Evidence (run) | Keep when moving it (inferred) |
| --- | --- | --- |
| `F/8889/resolveInfo.ts:3,82–84,107,116–118` selects the missing dependency question for the taxpayer or spouse by `ca_return` key. `8889/eligibility.ts:41–43` distinguishes ineligible from unanswered. `8889/missing.ts:43` asks the question. | `federal/8889/lawAuditLimits.test.ts:104–121` checks that a dependent gets zero on lines 3 and 13. No overlap with these keys in `jisao`, `carlinya` or `gabrelle`. **Read** the wait in `claimable/claimableAsDependent.test.ts:216–227`. | Keep the correct person's question. Losing it can let the health savings account limit compute before eligibility is known. |
| `F/8958/resolveInfo.ts:2,56–82,134–167` uses `filing_status.california` as evidence of a registered partnership for a single or head-of-household federal filer after stronger evidence. | `federal/8958/form.test.ts:178,198–213` exercises that fallback. Removing the status from `annoura` and `reanne` changed state forms only. Neither files 8958. The one 8958 sample, `careane`, lacks that fact. | Keep an explicit answer ahead of the inference. Otherwise a partner can be asked again or treated as a spouse. |
| `F/schedule-a/stateIncomeTax.ts:17,113–147` adds the prior overpayment once and recognizes mandatory state funds in W-2 box 14. `worksheets/priorYear/resolveCalifornia.ts:40–41` writes the credit from Form 540 line 98 to the key at `facts/kinds/caPayments.ts:14`. | `federal/schedule-a/stateIncomeTax.test.ts:61–69,105–114`. See `karldin/facts.ts:68–71,132–136,196–201` and `karldin/expected.ts:52–53` for the opening example. Dropping only the $21,000 SDI entry gives $125,320. The prior credit affects federal line 5a there. On `zerah` removing it changes only state forms. | Preserve old credits, incoming labels and voluntary-plan exclusions. Never add the California estimate a second time. |

**Read.** The dependency answer has a longer route. `facts/kinds/caDependentOfAnother.ts:12–14` and `facts/kinds/caHealthCoverage.ts:127–135` feed `claimable/claimableAsDependent.ts:58–77,129–145` with other answers. `F/1040/answers.ts:149–157,166` shares the result. Renaming only the three imports above misses these readers.

| Reader (read) | What must stay the same (inferred) | Check (run unless marked read) |
| --- | --- | --- |
| `F/1040/resolveInfo.ts:210`, `1040/adjustmentsAndDeductions.ts:57–60`, `1040/deductions.ts:106,151` | Question, checkboxes and deduction on line 12e | `federal/1040/answers.test.ts:246–259,290–300`. Removing these answers on `chesmal` changed line 12e and Schedule 8812. See `chesmal/facts.ts:120–121` and `chesmal/expected.ts:68–69`. |
| `F/2120/resolveInfo.ts:54–60` | A filer who can be claimed fails the relevant support test | `haman` covers the form. `federal/2120/relativeTests.test.ts:161–163,179` exercises the test helper. No direct California key in that sample. |
| `F/8962/resolveInfo.ts:208–213,296–297`, `8962/bindings.ts:87–89`, `8962/lines.ts:39–40` | Keep family size and premium credit eligibility separate | No synthetic sample files 8962. **Read.** `federal/8962/lawAudit.test.ts:443–482` covers one and both spouses. |

**Run.** Eight synthetic returns carry one or more of the three dependency keys. Removing the group changed filings, fields or questions in four. Besides `chesmal`, `adelorna`, `lelaine` and `mezar` changed on the state side or in pending questions. `jarna`, `kairen`, `malind` and `mayam` showed no such difference.

**Read.** Another input takes a different path. The California business credit on FTB 3820 identifies a business through its FTB 4197 activity. The credit and a matching activity are both necessary for this inference. `facts/kinds/section280E.ts:36–59` marks that business subject to federal expense restrictions under IRC 280E. Follow `business.ts:430–444`, `activitiesOnReturn.ts:543–544` and `interestLimitOnReturn.ts:68` in that folder to `F/schedule-c/resolveInfo.ts:56`, `subjectTo280E.ts:25–35`, `bindings.ts:88,395` and `section280E.ts:67–70`. The state adjustment travels separately through `C/schedule-ca/section280E.ts:14–17,58–102`.

**Run.** `liah/facts.ts:96–111,241–246` links both records. `nalesean/facts.ts:64` states the restriction directly. Their Schedule C line 31 checks are `liah/expected.ts:29` and `nalesean/expected.ts:31`. Removing either link alone changed seven federal forms on `liah`, including Schedule C and Form 1040. `federal/schedule-c/section280E.test.ts:143–165` checks matching and unrelated businesses. `state/ca/schedule-ca/section280E.test.ts:50–69` checks the state side. **Inferred.** Keep this inference when separating facts. A missing link can restore expenses to the federal return. **Read.** Separately, `facts/kinds/activitiesOnReturn.ts:445–467` totals the expenses California restores after federal credits reduce them. See `C/schedule-ca/activities.ts:238`.

**Run.** I also omitted one key at a time across all 333 cases. I matched facts and decisions containing a whole segment of `ca`, `california`, `ftb`, `540` or `540nr`, ignoring case and splitting on dots, underscores and hyphens. **Seven of 1,286 omissions changed a filed federal form or field.** Four came from the dependencies above (`chesmal`, `karldin`, both links on `liah`). **Read.** The other three removed ordinary records with state names in their IDs, including two payers (`annoura/facts.ts:244`, `jisao/facts.ts:125`) and a Schedule H wage record (`geofram/facts.ts:185–186`). A key search alone misses state data inside a record, such as the rental amount below.

### B. State behavior a path search misses

| File and route (read) | Risk if moved (inferred) | Sample or check (run) |
| --- | --- | --- |
| `F/8958/lines.ts:74–118,220–225,260–270` selects community jurisdictions and the treatment of income from separate property. `F/1040/communityProperty.ts:2–24` describes the downstream split and the schedules that still stop. | Turning every separate asset into a separate income stream changes the spouses' shares. Keep the classification and the federal split arithmetic separate. | `careane/facts.ts:93,215–235,461`. `federal/8958/lines.test.ts:337–344` assigns the nonowner $300 in Texas and $0 in California on $600 interest. |
| `F/schedule-d/homeExclusion.ts:119–133` checks for a gain, Peace Corps service and a possible larger state exclusion. `realEstateSales.ts:30,49,163–169,203` collects the reason. `saleDocuments.ts:34,81` carries it to `C/schedule-ca/capitalGain.ts:27–36`. | Losing any link silently drops a stop on Schedule CA line 7a. Give California the sale facts and federal exclusion result. Keep the federal calculation intact. | No sample supplies the service flag. `federal/schedule-d/homeSaleGaps.test.ts:81–103` checks a failed and a met federal test. |
| `F/rentals/dwellingUse.ts:87–102` scales the state prior depreciation by rental use. `C/3885a/lines.ts:169` falls back to federal depreciation. | Preserve the share and the state amount. Dropping the latter can remove a return attachment. | Removing just that amount removed Form 3885A in `noal` and `olver`. Both have zero personal days (`noal/facts.ts:86,95`, `olver/facts.ts:43,79`). `state/ca/3885a/lines.test.ts:37,51` checks state amounts. **Read** `federal/schedule-e/personalUse.test.ts:114–129` for the share. **Inferred.** Add a combined mixed-use check. |
| `F/returnNames.ts:18–23` reads `baseFilingInfo.ts:37,82` through `resolverInputs.ts:245–246`. California may file jointly when the federal return names one partner. | Put the state wrapper with its callers. Keep the generic formatter. Otherwise a partner can vanish from a header. | `annoura`, `reanne` and `state/ca/3540/lawAudit.test.ts:179`. |
| `F/8829/deductionChoice.ts:27–39,51–57` mentions California in a warning. The condition reads the federal deduction choice and Schedule A decision. | Make the warning neutral and keep the stop for duplicated home expenses. | `berisha` exercises 8829. `federal/8829/form.test.ts:79` specifically exercises the stop. |

**Read.** Shared facts can stay shared. `F/1040/answers.ts:102,179` uses `facts/kinds/returnHeader.ts:29` and `facts/kinds/returnPreparer.ts:11`. `F/1040/headerAnswers.ts:60–69` and `1040/signing.ts:68–84` mention Form 540 but read ordinary address and preparer data. The separate federal refund choice at `1040/filingInfo.ts:167–168` also needs no move.

**Run.** In the other direction, 203 California source files have 383 import or re-export references to 164 federal files, including types. **Read.** Examples include the federal AGI line read in `C/540/taxableIncome.ts:43–51`, the withholding list in `C/540/withholding.ts:7–26` and the header helper in `C/3540/bindings.ts:12,156`. **Inferred.** Allow states to read federal results and reuse common helpers. Preserve the difference between a missing line and zero.

### C. Reconcile the searches

**Run.** From `engine/src/federal`, `git grep -l state/ca -- .` finds **22** files. The next table accounts for each file. Across 2,087 federal TypeScript files I resolved 10,064 module references and followed 19,187 import/export names with the TypeScript checker, including aliases through the facts index. None resolved into a state folder. No literal federal form or field reference matched the 62 California form IDs, and I found no California filing-decision lookup there. This check cannot rule out arbitrary computed keys.

| Where (read) | What those files say (read) |
| --- | --- |
| 14 notes, each `<folder>/QUESTIONS.md` | `172:164–165`, `461:152`, `4970:78`, `4972:76–77`, `5471:30`, `6252:128,197`, `6765:100`, `7204:91`, `8615:10`, `8826:19`, `8833:74`, `8844:80`, `8941:103`, `8994:30`. Cross-references only. |
| Eight comments in `.ts` files | `4562/assets:5` depreciation, `4952/otherIncome:10` investment income, `6252/totals:135` installment reporting, `8615/resolveInfo:34` child income, `schedule-a/giftLines:62` gifts, `schedule-a/stateIncomeTax:47` withholding, `schedule-c/section280E:5` and `schedule-c/subjectTo280E:19` disallowed costs. The withholding file also has the independent payment read in A. |

**Run.** The wider `rg -il -g '*.ts' 'California|\bCA\b|must_file_ca' .` finds **42** files (39 case-sensitive). Of 14 with executable matches, nine are in A/B and five are in the first three rows below. Removing comments with the TypeScript printer eliminates the other 28. `8889/resolveInfo.ts` escapes this search because the underscore in `CA_DEPENDENT_OF_ANOTHER_KEYS` continues the word.

| Federal sites (read, `.ts` unless shown) | Treatment (inferred) and checks |
| --- | --- |
| `2555/dates:38–40,79–127,159–166`, `8908/lines:140–144` | Keep federal geography for a foreign tax home and eligible homes. Preserve the exception for bare “Georgia” in 2555. **Run** `bair`, `romanda`, `edelle`, `federal/2555/qualifies.test.ts` and `federal/8908/lines.test.ts`. |
| `8379/lines:17–27`, `8844/zones:13–58,75–77` | Keep the names for line 5 and the federal list of empowerment zones. **Run** `erian`, `jaret`, `marin` and the two forms' `lines.test.ts` files. |
| `schedule-h/partII:29–42` | Keep the 2025 federal unemployment credit reductions (CA 0.012, VI 0.045, otherwise zero). **Run** `geofram/facts.ts:110–112,185–186` and `federal/schedule-h/partII.test.ts:149–158`. |
| `8958/lines:19–99,132` (also counted in B) | Preserve the complete domestic list, community jurisdictions and RDP subset even when only two states have profiles. **Run** `federal/8958/form.test.ts:94–109,178–213`. |
| Comments alone, besides seven in the path table | `1040/communityProperty:6–7`, `2106/filingInfo:32`, `2441/lines:113`, `4952/resolveInfo:53`, `6251/bindings:175`, `7205/figures:268`, `7218/types:46` (activity letter CA), `8814/sharedConditions:2,8,13`, `8824/deadlines:44`, `8853/results:3`, `8889/filingInfo:79`, `8889/otherIncome:102`, `8889/results:5`, `8915-f/resolveInfo:138`, `982/filingInfo:15`, `982/form:53`, `982/resolveInfo:31`, `schedule-a/bindings:350`, `schedule-a/giftCategories:97`, `schedule-a/giftLimits:106–107`, `schedule-d/bindings:63`. Keep the explanations. |

**Read.** These groups use other state names, postal codes and form labels. **Inferred.** Keep each with the federal rule or the published form. Put the enumerations in reviewed data and have code read them through a neutral lookup.

| Purpose | Additional federal references |
| --- | --- |
| Alaska dividends and pipeline credit | `schedule-1/{bindings:94–95,filingInfo:68–69,resolveInfo:101,145,152,225,types:54}`, `8814/{bindings:78,children:145,filingInfo:18–19,39–40,lines:121–149,totals:12,33–40,types:26}`, `4952/{bindings:39,incomeLines:39–50,68}`, `8960/{modifications:90,102,otherIncome:133}`, `172/reads:57`, `schedule-eic/worksheet1:213`, `3800/{rows:112,types:1608–1625}`. **Run** `federal/8814/lines.test.ts:51–59` for the dividend split. |
| Alaska and Hawaii poverty tables, D.C. coverage and homebuyer credit | `8962/{bindings:33–34,54–55,126–136,resolveInfo:86–87,filingInfo:30,types:26–30,core:3,16,41}`, `1040/header:26,38`, `8859/{resolveInfo:1,6,15–31,types:4}`, `schedule-3/types:42`. |
| Federal fund labels, references and examples | `schedule-a/stateIncomeTax:107–130` (CA, NJ, NY, RI), `8915-f/{designations:33,87,lines:12,106,periods:16}` (Virginia source), `8936-schedule-a/bindings:205`, `8828/lines:173`, `5471-schedule-o/people:18`. The first group affects amounts. The rest are source or address references. |

**Read.** Additional Form 540 references in comments are `1040/adjustmentsAndDeductions:51`, `1040/answers:144`, the header and signing sites in B, `schedule-2/resolveInfo:161`, `schedule-8812/resolveInfo:76` and `schedule-a/stateIncomeTax:46,55`. Other FTB pointers describe shared inputs, differences or downstream readers. See `2441/filingInfo:46`, `2441/lines:21,88`, `2555/lines:35`, `3468/lines:54`, `3903/resolveInfo:30`, `4562/assets:46,271`, `4562/filingInfo:10`, `4562/lines:4,230`, `461/resolveInfo:130`, `4835/farmTotals:15`, `4835/filingInfo:11`, `4952/lines:149,153,169`, `8582-cr/bindings:101`, `8582-cr/form:49`, `8582/activities:279,287`, `8582/allocation:233`, `8582/magi:32`, `8814/children:108`, `8824/exchange:68,138,164` and `8853/filingInfo:19`.

### D. Where users see state assumptions

**Read.** These are the main instructions, screen text and the helpers that supply it. **Inferred.** A filing label needs a filed return. A library label needs an available source. Those are different conditions.

| Source and lines (read) | What to change or preserve (inferred) |
| --- | --- |
| `cade/src/mastra/agents/cade.instructions.ts:8,19–23,53–56,62,75,85–87,94,101` | Separate full-year California scope, benefit and tax examples, model of the two forms and address examples from federal intake. |
| Same file `133–134,195–198,200,226–231,252–282,350` | Move payment, residence, refund, county and use-tax directions to the selected skill. Preserve the federal blindness question. The Oakland, Burlington (CA or VT) and county examples are instruction text. Also see `cade/src/mastra/deductions/lifeQuestions.ts:21,55–56` for vehicle registration. |
| Same file `288,295,300,308,313` | Base the refund choices, summary and missing-document advice on the actual forms and returned links. |
| `U/HomeView.tsx:47,55,73`, `overview/MoneyStrip.tsx:21–24,57–66`, `inspector/ReturnInspector.tsx:46–54`, `chat/ConversationStart.tsx:9` | Replace fixed California balances, filing labels and the chat example. `desktop/src/engine/engine.worker.ts:30,68–72,191,202,211–215,240` currently singles out 540. A null amount alone cannot tell whether a form files. |
| `U/DeductionsStrip.tsx:54`, `overview/DeductionsComparison.tsx:11,29`, `overview/LastYearReturn.tsx:114`, `TaxPictureView.tsx:307` | Use the available comparisons and the prior packet's actual forms. See `deductions/evaluate.ts:95,172,198–207,279–286`, `desktop/src/core/taxPicture.ts:245–246,261,293,352–355` and `desktop/src/core/lastYearPicture.ts:20`. Keep the prior year distinct from this year. |
| `U/ask/AskStart.tsx:5–7,18`, `ask/QuestionForm.tsx:5–9,34,41,54,72`, `CommandPalette.tsx:100,178`, `HomeView.tsx:289` | Supply examples, filter choices and search copy from available collections. Respect an explicit selection. |
| `U/LibraryView.tsx:22`, `LawReader.tsx:19–23,71,147`, `library/LibraryTabs.tsx:12–14`, `library/SearchForm.tsx:7,30–32`, `library/useLibrarySearch.ts:8–12`, `libraryInfo.ts:7–12,22–24,49,59`, `useCanon.ts:29–31` | Keep publisher, conformance notice, section prefix, search and switch behavior together. `U/AskAnswer.tsx:16` is a citation comment. `desktop/src/kernel/types.ts:43–44` and `desktop/src/canonHost/lawReader.ts:38` encode the source identity. |

### How to hold the line

**Inferred.** Start with the import test. For existing violations, record precise file, symbol and reason, and shrink the list as each move lands. Reject new state-specific fact, decision and form identifiers in federal logic, and hard-coded state names in prompt strings, templates, JSX text and props. Check composed screen text too. Allow a sourced federal table or printed field by symbol, never by exempting an entire file. Ignore comments, generated catalogs, user data and unrelated codes such as `CT-2`, `MA MSA` and K-1 box codes. Test both a forbidden label and an allowed federal row.

**Run.** I inventoried 333 made-up scenarios, ran 35 selected returns through `engine/tests/golden/runScenario.ts` with PDF checks off and ran 345 checks in 18 focused test files. All passed. These checks guard existing behavior. They do not independently establish the law. I compared filed fields and `pendingInputs` after omitting only the named facts from `evaluateScenario` inputs. I used only the synthetic subset for the reported results. No code or sample changed. **Read only** for prompts, screens and PR overlap. No app window or model ran.
