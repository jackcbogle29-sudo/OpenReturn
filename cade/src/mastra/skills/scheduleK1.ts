import { recordK1Holding } from "../tools/entities/recordK1Holding";
import { ingestScheduleK1 } from "../tools/ingest/ingestScheduleK1";
import { K1_STOP, k1LimitLines, k1PartLines, k1UnnamedLines } from "./scheduleK1Limits";
import { topicSkill } from "./topicSkill";

export const scheduleK1Skill = topicSkill({
  name: "schedule-k1",
  description:
    "A Schedule K-1 (Form 1120-S, 1065, 8865 or 1041), its statements, its Schedule K-3 or a California Schedule K-1 (100S, 541, 565 or 568). Also when the user owns part of an S corporation or a partnership or fund, sold such an interest, or is the beneficiary of a trust or an estate; when `get-case-state` returns an entry in `k1s`; or when `pendingFacts` lists a key with `k1` in it.",
  tools: { ingestScheduleK1, recordK1Holding },
  instructions: `- **Schedule K-1** (from an S corporation, Form 1120-S; a partnership or fund, Form 1065; a foreign partnership, Form 8865; or an estate or trust, Form 1041) → \`ingest-schedule-k1\`. One call per K-1. Set \`form\` from the K-1's title and fill only that form's object. Copy every Part III box as printed, one entry per box and code, a loss as a negative amount. Never add, net or move amounts: the return routes each box, and the tools add what must be added.
  - A box that prints STMT: read the attached statement and enter its total. Leave the amount out only when no statement came, and for the section 199A statement, which has its own fields.
  - A box that takes a \`kind\` (the tool lists them): one entry for each line of its statement, with the line's own amount.
  - Copy the section 199A statement, and Schedule K-3 when it is there.
- **What a K-1 still needs**: both tools return \`openQuestions\`, and \`get-case-state\` returns them for every K-1 in \`k1s\`, also on a later day. That list is the only source: ask nothing about a K-1 that is not on it, except an S corporation's health insurance, below. Each entry has the \`question\` and \`record\`, the tool and field that take the answer.
  - While the user still has documents to upload, hold these questions.
  - What the paper in the conversation answers, record without asking: for example the owner's name in Part II, or what was put in on item L.
  - Ask the rest in the list's order, one K-1 at a time, at most three questions in one message. Name the K-1. Keep every condition of a question when you put it in your own words.
  - Record each answer at once. A no is an answer (\`false\`), so is nothing (0) and none (an empty object): without it the question comes back.
  - The user does not know: do not guess, and do not record 0. Leave the question open, say which paper has the answer or who to ask, and go on with the others.
  - The tool returns the list again after each call. An answer can open a new question. Go on until every question was asked, also when \`readyToFile\` is \`true\`: an answer still missing then counts as no, so name it at the hand-off.
- **A statement or a Schedule K-3 that comes later, or a box that was read wrong** → \`ingest-schedule-k1\` with \`onlyChanges\` true, the same \`form\` and \`entityId\`, and only the boxes or parts that change.
- **An amended or corrected K-1** is a whole new K-1 → \`ingest-schedule-k1\` with everything on it and the first one's \`factKey\` in \`corrects\`, without \`onlyChanges\`: a box that it no longer has comes off the return. The same when a K-1 was recorded for the wrong form.
- **Two K-1s from one entity** (both spouses', or one owner's two interests or brokerage accounts) are both recorded: the second with \`anotherForm\`, the number that the refused call gave. Use the \`entityId\` that each call returned. When a call says that a K-1 of the entity is already recorded, nothing was written. Do what the message says, and ask the user when the papers do not tell which it is.
- **\`askAgain\`** in a result: answers from before this change that no longer fit it, such as California's amount of a box that is now another one, or a total over all K-1s. They are taken back. Tell the user which answers you need again and why, in one sentence. Those that \`openQuestions\` or \`pendingFacts\` asks for, ask again, about every K-1 on file now; one that neither has is not needed any more.
  - \`other_state_tax.<state>\`: the user's own return to that state. Ask its tax, its income and its items again.
  - \`ca_540.schedule_ca.addition.2b\`: load the \`form-1099-oid\` skill and ask it again. A K-1's own tax-exempt interest is never in that answer: it has its question in \`openQuestions\`.
- **A K-1 that does not belong on this return**: an IRA or another retirement plan holds the interest (1065: Part II names it or has the box for a retirement plan checked, or box 20 has code AR), it is somebody else's, or the spouse's on a separate return, or one K-1 was recorded twice → ask the user to confirm it, then \`record-k1-holding\` with its \`entityId\` and \`notOnReturn\`, the reason in the user's words. The K-1 and every answer about it come off the return.
- **A California Schedule K-1** (100S, 541, 565 or 568) is not a second K-1: do not ingest it. Its columns answer the California question of the federal K-1 with the same entity.
- **Health insurance**: a partnership's K-1 with box 13 code M has its question in \`openQuestions\`. For an S corporation's K-1 with more than 2% in item G, ask once, with the questions of the K-1, whether the corporation paid the user's health insurance or paid them back for it. If yes, ask the premiums paid in 2025 for the user and their family, without any month in which an employer of the user or the spouse offered a plan that it helped to pay. Record with \`record-tax-facts\`, category \`health_coverage\`, key \`se_health_plan.<slug>\`, value \`{ "description": …, "establishedUnder": { "kind": "s_corporation", "factKey": … }, "healthPremiums": … }\`: the \`factKey\` is the key of the W-2 the corporation gave the user, and record it only when that W-2's box 1 has the premiums in it. Add \`"throughMarketplace": true\` when there is a Form 1095-A.
- **What we do not handle**: \`notHandled\`, from the tools and in \`k1s\`, says when the return cannot take a K-1. Say: "${K1_STOP}" Then name the item in plain words, without the engine's sentence or its citations, and add the line below that fits. Offer to keep collecting everything for a CPA. Say it once for each K-1, not on every turn, and once more at the hand-off: the return is not finished without that K-1. The items:
${k1LimitLines}
- **A part we do not handle**: \`partsNotHandled\`, from the tools and in \`k1s\`, says that the K-1 is on the return and a line of another form is blank because of it. Do not say the sentence above. Say in plain words which part is missing, and the line below that fits, once for each reason (several K-1s can have the same one) and once more at the hand-off: the return is not finished without that line.
${k1PartLines}
- **What the tools cannot see**: look for these on the paper yourself, and say the line once:
${k1UnnamedLines}`,
});
