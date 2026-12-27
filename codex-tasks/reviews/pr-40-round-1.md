# Pull request #40, the split by state: round 1

Reviewed at `1904d9dbf`, branch `codex-job-36`, against `main` at `4563002f2`. Push the fix to that branch. Text only.

**Close with:** `Review answered: pr-40 round 1`

The facts hold. I resolved every import in `engine/src` again, with types, re-exports and dynamic ones: 2,087 federal files, 10,064 references, none into `state/`. The three California readers, the `karldin` and `liah` results, 203 files reading 164, the 42 files, the 62 forms and about 25 sampled file and line references are right too. What is left is what the maintainer reads first.

1. **Name the one indirect link beside "zero imports".** `engine/src/filingInfo.ts:16` takes the type `CA_SPECS` from `state/ca/index.ts`, and 222 federal files import `filingInfo.ts`. It is a type only, and it is the only way from federal code to `state/ca/`. Today it stands in step 2 alone. He will look for it, because the opening corrects his count.

2. **Say that nothing is counted twice today.** "Adding both counts it twice" can be read as a fault in the engine. Line 5a of `karldin` takes the $10,000 once, from `state_local_tax.estimated_payments`, and never reads `ca_payments.estimated_tax`. Say that, then the warning: a move that adds the California answer would count it twice.

3. **Bring the Schedule C link to the top, with its size.** It is the quietest way to a wrong federal return. On `liah`, without either FTB record, Schedule C line 31 falls from $1,020,000 to $357,378, and nothing is asked.

4. **Put the real choice to him.** His rule in issue #1227 is that federal code names no state, and he gives Form 8958's list as the example. That list needs nine states, and there will be two profiles. Question 2 should say so and offer the choice: a complete, sourced federal table that is the one allowed exception, or a small profile for each of the nine. Recommend the first. Today the question hides that it departs from his rule.

5. **Make step 2 hold only what something reads.** "Its forms" has a reader at once: `state/index.ts` builds its lists from the profiles. Nothing reads the income tax or the community property entry until steps 4 and 5. Add each with its first reader. Say that step 1 passes on today's code and guards against a new import only. The test that refuses a state's name is a later step.

6. **Drop question 3.** Issue #1227 already answers it: `careane` changes together with the rule on production royalties.

7. **Shorten.** It has about 2,900 words, 790 of them before the evidence. Aim for 400 before the evidence:
   - the decision asked for, in two sentences;
   - what was found: points 1 to 3 above and the three readers, a line each;
   - steps 1 and 2 with their files and what stays the same, and steps 3 to 6 as one line each;
   - the two questions, each with the recommendation.

   Everything else goes under "Evidence": the profile table, the full order table and the overlaps with open pull requests. There, mark a whole table or paragraph once as read, run or inferred. It now has more than 50 marks. Write paths in full, without `F`, `C` and `U`. Cut the list of files with comments alone, the paragraph on Form 540 references and the closing count of runs down to one line each with the search that finds them.
