# Job 61: Cade asks where the person lived first, and finishes a full-year Texan's federal return

Two parts, in this order. Each is one pull request. **61a is handed in as #56:** it was fit at `6ebd02076`, and the live test brought one more small round. **61b is done:** #58 is reviewed and fit at `e6bef2968`.

| Part | What | Branch | Base | Marker line | Waits for |
| --- | --- | --- | --- | --- | --- |
| **61a** | A Texan's conversation, with a Texas skill | `codex-job-61` | the head of `codex-job-60`, pushed as `codex-base-61` | `Queue job: 61` | [Job 60](60-texas-engine.md) handed in: Cade records the new answer that it adds. If job 60 is corrected later, merge the correction in |
| **61b** | California's rules move into a California skill, word for word | `codex-job-61b` | the head of `codex-job-61`, `6ebd02076`, pushed as `codex-base-61b` | `Queue job: 61b` | 61a reviewed as fit. It goes to the maintainer only after a person has run it with a real model |

They are two because the first adds something and can be checked without a model. The second adds nothing for anybody, and its one risk, that a model forgets to load the skill, shows only with a model. The Texan must not wait for it.

This file replaces job 34. Background: `docs/texas.md` on `texas-findings` (number 2 of its list) and step 5 of `docs/state-split.md` on `state-split-findings`. Issue #1227. The maintainer has settled that state skills live under `cade/src/skills/`, and that only Texas is added.

# Part 61a: a full-year Texan

**Goal.** Cade settles where the person lived in the tax year before he says anything about a state. Someone who lived in Texas all year gets a federal return from start to end, hears once that Texas has no income tax return, and gets one question about California: did any income come from there. A Californian's conversation does not change.

## Success

"Ran" is `83985b948` with the made-up Texan `falendre`. The rules come first. Texas "may not impose a tax on the net incomes of individuals" (Constitution, article VIII, section 24-a). A nonresident files with California only for income "with sources in California" (`ca-540nr-booklet-2025::sec::do-i-have-to-file::b01`).

| Person | Expected | Today |
| --- | --- | --- |
| Texas all year, alone or a couple on a joint return, no income from California | One question where they lived, one about California income, both for everyone on the return. No other California question, default or total. Federal return ready | **Read:** his scope turns them away. **Ran:** the engine is ready for them. On all 105 made-up Texans the only California question left is the filing decision. Tax $25,361 and refund $2,139 are the same before and after it |
| The same, but they say yes or are not sure, or a record names California (a rental or business address, W-2 box 15, a payment to California) | He says that he can't finish a California nonresident return yet, and offers the CPA. The return stays open and shows no totals. He never says that no California return is due | **Ran:** with the filing decision answered no and a rental in Fresno, the return is ready and says nothing. His table tells him to record exactly that no |
| California all year in 2025, now with a Texas address, or the other way round | The year counts, not the address | |
| California all year | The same questions, defaults and words. Not asked where they lived when the answer is on record | |
| A move during the year, a couple with one Californian, any other state | As today: he says what he can't do and records no residency, so the return stays open | **Ran:** open on the filing decision |
| Texas, married filing separately | He says that he can't finish it yet, because Texas counts what either spouse earns as shared. He records no residency | **Ran:** ready, with no Form 8958 and no word on shared income |
| Said Texas, later corrects it to California or to a move | He records the residency again, and the return opens again by itself | **Ran:** with the filing decision answered no and `full_year`, it stays ready with no California return |
| Deductions conversation, Texan after the no | Eight questions. None names California, and none is only for a California deduction | **Ran:** nine. Two are California's: the vehicle, and the adviser's fees, which the federal return does not deduct |
| Deductions conversation, Californian, or residency not known yet | The nine questions of today, word for word | |

## Structure

**`cade/src/agents/cade.instructions.ts`: four small edits.**
1. A short new section, joined in before `identityFacts` (line 73), so that it stands before the first California item. It says: settle where they lived before anything about a state; what counts as confirmed; and where each answer leads: California scoping, the Texas skill, or outside the scope.
2. Scope, line 8: add the full-year Texan after the Californian's words.
3. The rows for `must_file_ca_540` and `ca_residency`, lines 201 and 202. The first says "otherwise `false`", which is wrong for a Texan with California income. The second supports only `full_year`.
4. The California payments bullet, line 140, applies when California files. The federal bullet above it already uses these words.

**`cade/src/skills/texasResident.ts`,** a skill like the others with no tools, and one entry in `skills/index.ts`. Its description says when to load it: everyone on the return lived in Texas all year, the residency on record is `non_resident`, or the pending list names `has_ca_source_income`. It holds:
- What to record, and the one sentence on Texas.
- The California question in plain words: work they did while in California, also when the pay came later, as with shares that vested; a rental; a business; property they sold. Not California income for a nonresident: a pension or an IRA (booklet for Form 540NR, lines 4b and 5b), and work done in Texas for a California employer (FTB: only services "physically performed" there). It may add "or another state", but it stays one question.
- What follows a yes, a no, a record that names California (it counts as a yes, whatever they say) and a corrected residency.
- After a no: leave out whatever the instructions or another skill ask for California, Form 540 or the FTB, the California refund decision, and the California sentence of the hand-off.
- What is not done yet, said when it applies: separate returns, another state's return, and the sales tax deduction for someone who itemizes. An amount of sales tax that they state works today (`other-income-and-deductions`). He neither works it out nor promises it.

**What he records** is the table "What job 61 records" in [job 60](60-texas-engine.md): `decisions.scope.ca_residency` = `non_resident`, with Texas and each person in the rationale, then `decisions.scope.has_ca_source_income`, `false` for a no and `true` for a yes. Not sure: nothing. A `true` leaves `decisions.scope.must_file_540nr` open, and Cade leaves it open too. He never answers `must_file_ca_540` or `must_file_540nr` in place of it: such a no hides a later correction or a later W-2. The one exception is a Texan who first counted as a Californian: when Form 540 is asked again, it is `false`.

**No new fact and no profile field.** The old branch added `identity.full_year_texas`. No code needs it: the deductions conversation needs only "nonresident of California". For the same reason the state profiles get no income tax field here, since a sentence in a skill is not a reader. The first code that must tell Texas from another state brings its own field.

**The deductions conversation.** One function gives the questions of this return, and every reader uses it: `deductions/flow.ts:63-96`, and `planLifeAnswers`, which writes the question's words into the source note.
- Unless the residency on record is `non_resident`, it returns today's list itself.
- For a nonresident the vehicle question keeps its id and its 0, and asks what the federal line needs. Schedule A line 5c takes personal property taxes "based on value alone" and "imposed on a yearly basis". So: a yearly tax on a car, a boat or other personal property, based on its value.
- When neither Form 540 nor Form 540NR files, a question whose items the federal return never deducts is left out. The catalog knows them: `DEDUCTION_ITEMS[].federal.deducts`.
- `cadeDeductions.instructions.ts:7` speaks of both returns to everyone. Change only that phrase.

**`cade/AGENTS.md`:** one line, that a state's rules are a skill chosen by the confirmed residency.

**From the old branch** take the idea of its tests: `falendre`, who records the answer Cade's way after job 60, and the two question lists compared. Drop the rest. It put three paragraphs on Texas into every turn of every person. It marked the vehicle question as already settled, and **ran**, that asks a Texan who said no to everything for the amount of the "Vehicle license fee". It kept the adviser's fees.

## Traps

- **Confirmed means their own words,** for the whole year and each person on the return. Ask about "home": a Californian on a job in Texas still has a home in California, and is not a full-year Texan. Documents and addresses only suggest the answer.
- **The pending list keeps the California question open** until it is answered, so the hand-off can't pass it. Two things the list can't do. A no about Form 540 from an earlier time hides the question, so Cade asks it whenever its answer is not on record. And the rule "walk them in order" would settle `must_file_540nr` after a yes, so the skill says that it stays open.
- **A Californian's words that stay as they are:** the health insurance question, the defaults for use tax and mailing address and their list at the summary, the county rule, the payment keys, both refund decisions, the hand-off sentence, all nine life questions. Show the difference between the two whole prompts in the pull request: only the edits above and one line in the list of skills may appear.
- `itemized_last_year` has no items. "Every item is California's" is true for an empty list and would drop it.
- The adviser's fees stay for a nonresident who files Form 540NR: its Schedule CA asks for them.
- The ids in the tool's schema and the places at the open door stay whole.

## Confirmed and not checked

**Ran:** every "ran" above. A scratch version on the prototype of job 60, with the same key and values: a no gives a finished federal return with no California amount. A yes, a California W-2 that comes later and a corrected residency each open it again. The Texan gets the eight questions and can close the deductions conversation, whose summary names only the federal return. Cade's 86 nearest tests pass before and after the deductions change.
**Read:** every turn carries the whole instructions and one line for each skill. A skill's rules come only when Cade loads it.
**Not checked:** any real model. Nobody knows yet whether Cade loads the skill every time.
**Found, not for this job:** the instructions say that the federal deduction for blindness "is not supported yet". The engine gives it: with `identity.blind` the standard deduction goes from $15,750 to $17,750. Name it in the pull request.

## Owns, overlaps, leave out

**Owns:** `cade.instructions.ts`, `texasResident.ts`, `deductions/lifeQuestions.ts`, `flow.ts`, the call in `tools/deductions/deductions.ts`, the one phrase in `cadeDeductions.instructions.ts`, and their tests.
**Overlaps:** Job 60 adds its key's row to `workflows/reviewDecision/jurisdictions.ts`, which #46 on this fork changes too. This part does not touch it. Job 63 does not touch the main instructions. Its part 63b and #50 each add a line to `skills/index.ts`, and with #49 to `topicSkills.test.ts`: keep both sides. Its part 63d takes this skill's stop for separate returns out again. The maintainer's #1207 wraps the end of the instructions, and the closed #1204 and #1225 change the hand-off and California scoping. #48 and #51 share no file with it.
**Leave out:** a sales tax question, shared income, Form 540NR, a move, any other state, screens (job 62), a made-up couple for the whole intake. Someone who opens the deductions conversation before saying where they lived gets today's nine questions: better one question too many than a Californian who loses a deduction.

## Check

**Must fail first:** the Texan's question list, and the 0 with its source note in the new words; the residency value and the California answer key named in the instructions or the skill, taken from the engine's constants as `tests/unit/agents/paymentKeys.test.ts` does; the new section before the first California item. **Then** a Texan's case state after no answer, a no, a yes, a later California W-2 and a corrected residency. Test keys and order, not sentences.
**Run** Cade's unit and integration tests, and `npm --prefix desktop test`. Write "no real model has been asked" under Not run.
**For a person with a model key, later:** (1) the intakes of Alex and Madison (`npm --prefix desktop run e2e:intake`), same values as before. (2) A Texan with one W-2 from Austin: count the California questions, one. (3) The same with a rental in Fresno: he stops and gives no total. (4) A couple with one spouse in California. (5) A Texan who files separately. (6) A Texan's deductions.

# Part 61b: California's rules in a skill of their own

**Goal.** The main instructions stop carrying California's own steps. What a Californian is asked, told and recorded stays the same.

**Success**
Line numbers are those of `6ebd02076`.
- `californiaScoping` (from line 266) and the California payments bullet (line 148) are in `cade/src/skills/californiaResident.ts`, byte for byte. Compare them with the base by script.
- "California all year" leads to recording `full_year` and loading this skill, before any California question or default.
- A return with `full_year` on record whose conversation never loaded the skill loads it too. Every Californian who is halfway through is in that place on the day this ships.
- The pointers to California scoping (lines 77, 95 and 211, the defaults, and the last point of `texasResident.ts`, for a Texan who turns out to be a Californian) lead to the skill.
- `paymentKeys.test.ts` finds the California keys in the skill and the federal ones in the instructions.

**Stays:** the California rows in the shared tables, the hand-off, the scope list, the blindness question, and California lines inside other skills. The rule that the main instructions name no state comes later, with its own test.

**Trap.** Without the skill the keys still arrive in the pending list. Cade would then ask about use tax and the mailing address, which are defaults, and put the health insurance question in his own words. Only a real model shows whether that happens. So the pull request says "not before the intakes of Alex and Madison", and they run before and after with the same model. **Not in this job:** use no model and no key. Write "no real model has been asked" under Not run.

**Overlaps:** none with the rounds on #54 and #57. Job 64 tries Texas without this part. #1225 adds a rent question to California scoping. If it is open again by then, it goes first.

**Enough:** the move and the pointers. No rewording, no second state.
