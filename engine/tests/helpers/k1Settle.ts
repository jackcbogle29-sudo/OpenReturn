import { setImmediate } from "node:timers/promises";
import {
  isK1FactKey,
  k1EntityIdOf,
  makeW2FactKey,
  type K1Box,
  type K1FactValue,
  type K1Form,
} from "../../src/facts";
import { resolveFilingInfo } from "../../src/filingInfo";
import { k1OpenQuestions } from "../../src/k1Questions";
import { answer, type Answers, type FactRow, type Owner } from "./k1Answers";

/*
 * A return with K-1s, asked and answered until nothing about a K-1 is open.
 *
 * The return is the filing info alone: every form lists there what it waits for
 * (tests/integration/requiredInputs.test.ts), and evaluating the lines of a
 * return with hundreds of K-1s takes minutes.
 */

export const K1_PREFIX: Record<K1Form, string> = {
  "1065": "k1.partnership.",
  "8865": "k1.foreign_partnership.",
  "1120-S": "k1.s_corporation.",
  "1041": "k1.trust.",
};

export const own: FactRow[] = [
  {
    key: makeW2FactKey("acme"),
    category: "wages",
    value: { owner: "taxpayer", employerName: "Acme", employerEin: "00-0004101", box1: 500000 },
  },
];

const DECISIONS = {
  "decisions.scope.must_file_federal": true,
  "decisions.scope.has_digital_assets": false,
  "decisions.scope.has_foreign_financial_account": false,
  "decisions.scope.has_foreign_trust": false,
  "decisions.scope.must_file_8997": false,
  "decisions.itemize_vs_standard": "standard",
};

export interface Return {
  joint?: boolean;
  separate?: boolean;
  california?: boolean;
  /* A nonresident of California with income there: Form 540NR. */
  nonresident?: boolean;
  itemizes?: boolean;
}

export const decisionsOf = ({ joint, separate, california, nonresident, itemizes }: Return) =>
  Object.entries({
    ...DECISIONS,
    "decisions.scope.filing_status": joint
      ? "married_filing_jointly"
      : separate
        ? "married_filing_separately"
        : "single",
    "decisions.scope.must_file_ca_540": california === true,
    "decisions.scope.must_file_540nr": nonresident === true,
    "decisions.itemize_vs_standard": itemizes ? "itemized" : "standard",
    "decisions.scope.ca_residency": california ? "full_year" : "non_resident",
  }).map(([decisionKey, decision]) => ({ decisionKey, decision }));

/* The fact keys the return waits for: each filing form's own list. */
export function read({ facts, decisions }: Answers) {
  const filingInfo = resolveFilingInfo({ facts, decisions });
  const pending = Object.entries(filingInfo.missingInputs ?? {})
    .filter(([formId]) => filingInfo.mustFile?.[formId]?.value === true)
    .flatMap(([, keys]) => keys)
    .filter((key) => !key.startsWith("decisions."));
  return { filingInfo, pending: new Set(pending) };
}

/*
 * What K-1s add to the return but is no question about a K-1: a document to
 * attach, the credits that a low income opens, and the other answers of a form
 * that a K-1 amount files: the foreign tax credit (Form 1116), investment
 * interest (Form 4952), an itemizer's taxes on investment income (Form 8960 line
 * 9b) and Schedule E Part I. Other skills of Cade ask those.
 */
const NOT_ABOUT_A_K1 =
  /^(attachment|eic|ca_eitc|dependent_care|elderly_or_disabled|identity|foreign_tax_credit|prior_year|investment_interest|rental)\.|^state_local_tax\.allocable_to_investment_income$/;

/* A name from the code, or a part of a question that is missing. */
const NOT_PLAIN = /_|undefined|NaN|\[object|\.\.|: ;| {2}/;

/* Asks and answers until no K-1 waits; what still waits after a round that changed nothing. */
export async function settle(k1s: FactRow[], owner: Owner, situation: Return) {
  const answers: Answers = { facts: [...own, ...k1s], decisions: decisionsOf(situation) };
  const before = read({
    ...answers,
    facts: answers.facts.filter(({ key }) => !isK1FactKey(key)),
  }).pending;
  const asked: Array<{ id: string; fields: string; question: string }> = [];
  for (;;) {
    // Vitest's worker reports between turns of the event loop; these rounds are long.
    await setImmediate();
    const { filingInfo, pending } = read(answers);
    const waits = [...pending].filter((key) => !before.has(key) && !NOT_ABOUT_A_K1.test(key));
    const open = k1OpenQuestions({ filingInfo, facts: answers.facts, pendingFacts: [...pending] });
    /* A K-1 with nothing open is done: the next round reads only the others. */
    const busy = [...open.map(({ entityId }) => entityId), ...waits];
    answers.facts = answers.facts.filter(
      ({ key }) => !isK1FactKey(key) || busy.some((id) => id.endsWith(k1EntityIdOf(key)!)),
    );
    const fresh = open.flatMap(({ entityId, questions }) =>
      questions.map((question) => ({ entityId, question })),
    );
    if (fresh.length === 0) return { waits, asked, open, facts: answers.facts };
    for (const { entityId, question } of fresh) {
      const line = {
        id: entityId,
        fields: `${question.factKey} ${question.fields.join()}`,
        question: question.question,
      };
      if (NOT_PLAIN.test(line.question))
        return { waits: [`not plain: ${line.question}`], asked, open, facts: answers.facts };
      const again = asked.some(({ id, question }) => id === line.id && question === line.question);
      if (again)
        return { waits: [`asked twice: ${line.fields}`], asked, open, facts: answers.facts };
      asked.push(line);
      answer(answers, entityId, question, owner);
    }
  }
}

export const k1Fact = (id: string, form: K1Form, boxes: K1Box[], more: object = {}): FactRow => ({
  key: `${K1_PREFIX[form]}${id}`,
  category: "k1",
  value: { form, entityName: `${id} Co.`, entityEin: "00-0001065", boxes, ...more } as K1FactValue,
});

export const PROFIT: K1Box[] = [{ box: "1", amount: 1000 }];
