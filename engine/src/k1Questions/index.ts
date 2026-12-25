/*
 * The open questions of each Schedule K-1 on the return: for every fact key a
 * K-1 makes the return wait for, the answers that are missing, in plain words.
 * The key alone (`k1.holding.<id>`) names one fact that holds some thirty
 * answers. Also the answers the engine reads as "no" or "none" when nobody
 * gave them, where a yes changes the numbers (rule.ts `always`), and the
 * reasons why the engine cannot take a K-1 at all, or a part of it (partGaps.ts).
 *
 * The rules are in one file for each subject. They only choose what to ask:
 * the forms decide what the return waits for. A wait with no question is a
 * defect: tests/integration/k1Questions.test.ts runs every box and code of the
 * K-1s until nothing waits, and fails on the first one.
 */

import {
  CA_DISREGARDED_ENTITY_CREDIT_KEYS,
  isK1FactKey,
  k1EntityIdOf,
  k1FormOfKey,
  makeK1HoldingFactKey,
  readK1Facts,
  type K1Form,
} from "../facts/index.js";
import type { PassThroughEntity } from "../federal/passThrough/items.js";
import { isLossOrDeduction } from "../federal/passThrough/itemTypes.js";
import { limitContextFrom } from "../federal/passThrough/limits.js";
import { routeEntities, type RoutedEntity } from "../federal/passThrough/routing.js";
import type { FilingInfo } from "../filingInfo.js";
import { californiaViewOf } from "../state/ca/3801/californiaView.js";
import type { EvaluatedForm } from "../types.js";
import { BASIS_RULES } from "./basisRules.js";
import { BUSINESS_GAIN_RULES } from "./businessGainRules.js";
import {
  CALIFORNIA_AMT_RULES,
  CALIFORNIA_CARRIED_LOSS_RULE,
  CALIFORNIA_SALE_BASIS_RULE,
  californiaRule,
} from "./californiaRules.js";
import { OWNER_RULES } from "./ownerRules.js";
import { amountsUnread, PAPER_RULES, statementTotal } from "./paperRules.js";
import { k1GapReasons } from "./partGaps.js";
import { ofReturn, RETURN_RULES } from "./returnRules.js";
import {
  atRiskKeyOf,
  holdingKeyOf,
  isTrust,
  k1KeyOf,
  ofHolding,
  ofPaper,
  stockBasisKeyOf,
  type K1Case,
  type K1Question,
  type QuestionRule,
} from "./rule.js";
import { ENDED_RULES, SALE_RULES } from "./saleRules.js";

export type { K1AnswerField, K1Question } from "./rule.js";

export interface K1OpenQuestions {
  /* The id in the K-1's fact key. */
  entityId: string;
  entityName: string;
  form: K1Form;
  /* In the order to ask them. */
  questions: K1Question[];
  /* Why the engine cannot take this K-1, one sentence each; its lines stay blank. */
  notHandled: string[];
  /*
   * Lines of other forms that cannot be figured because of this K-1, one reason
   * each; the rest of it is on the return. Empty for a K-1 of notHandled, and
   * when the caller gives no forms.
   */
  partsNotHandled: string[];
}

/* The paper first, while the user has it in hand; then the owner's part; then California's paper. */
const rulesFor = (k1: K1Case): QuestionRule[] => [
  ...PAPER_RULES,
  ...ENDED_RULES,
  ...OWNER_RULES,
  ...SALE_RULES,
  ...BASIS_RULES,
  ...californiaRule(k1),
  CALIFORNIA_SALE_BASIS_RULE,
  CALIFORNIA_CARRIED_LOSS_RULE,
  ...CALIFORNIA_AMT_RULES,
  ...RETURN_RULES,
  ofReturn(
    CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome,
    (k1) => k1.california,
    "For each single-member LLC that passed a credit through to you, what is its name and how much California regular tax does its income add? Compare your tax with and without that LLC's income. Use zero for a loss.",
  ),
  ...BUSINESS_GAIN_RULES,
];

const RULE_BY_FIELD = new Map(
  [...OWNER_RULES, ...BASIS_RULES].map((rule) => [rule.fields.join(), rule]),
);
const textOf = (rule: QuestionRule | undefined, k1: K1Case) =>
  typeof rule?.text === "function" ? rule.text(k1) : (rule?.text ?? "");

/*
 * A wait that no rule above explains: a form reads an answer for a reason the
 * rules do not know (a K-1 whose only amount is a distribution waits for the
 * participation answer; Form 4952 waits for a STMT in box 20 code A). The
 * answers a form can still lack are asked in turn.
 */
const LAST_RESORT: ReadonlyArray<QuestionRule> = [
  ofPaper(
    ["boxes.amount"],
    (k1) => amountsUnread(k1).length > 0,
    (k1) => statementTotal(amountsUnread(k1)),
  ),
  ofHolding(
    ["materiallyParticipated"],
    (k1) => !isTrust(k1) && k1.holding.materiallyParticipated === undefined,
    (k1) => textOf(RULE_BY_FIELD.get("materiallyParticipated"), k1),
  ),
  ofHolding(
    ["allInvestmentAtRisk"],
    (k1) =>
      !isTrust(k1) &&
      k1.holding.allInvestmentAtRisk === undefined &&
      k1.entity.items.some((item) => isLossOrDeduction(item.type, item.amount)),
    (k1) => textOf(RULE_BY_FIELD.get("allInvestmentAtRisk"), k1),
  ),
];

const waitKeyOf = (rule: QuestionRule, k1: K1Case) => (rule.waitsFor ?? rule.factKey)(k1);

function questionOf(rule: QuestionRule, k1: K1Case): K1Question {
  const saleKeys = rule.saleKeys?.(k1);
  return {
    factKey: rule.factKey(k1),
    fields: rule.fields,
    question: textOf(rule, k1),
    ...(saleKeys && { saleKeys }),
  };
}

/*
 * One K-1's questions. A rule counts while its answer is missing and either
 * the return waits for the fact or the rule is asked always. A K-1 the engine cannot
 * take asks first what may be in the way or what another form needs of it; its
 * other answers change nothing, so they are asked only to end a wait. A passive
 * K-1 on a California return can need an answer for its California amounts alone:
 * a loss, or net income, that the federal K-1 does not have.
 */
function questionsOf(k1: K1Case, stopped: boolean, facts: K1QuestionInputs["facts"]): K1Question[] {
  const waits = (rule: QuestionRule) => k1.waits(waitKeyOf(rule, k1));
  const entity = k1.files("form-540") ? californiaViewOf(facts, k1.entity) : undefined;
  const california = entity && { ...k1, entity, holding: entity.holding ?? {} };
  const isOpen = (rule: QuestionRule) =>
    rule.open(k1) || (california !== undefined && rule.open(california));
  const open = rulesFor(k1).filter((rule) => isOpen(rule) && (rule.always === true || waits(rule)));
  const first = open.filter((rule) => rule.whenStopped === true);
  const asked = !stopped ? open : first.length > 0 ? first : open.filter(waits);
  const explained = new Set(asked.map((rule) => waitKeyOf(rule, k1)));
  const unexplained = [k1KeyOf, holdingKeyOf, stockBasisKeyOf, atRiskKeyOf]
    .map((keyOf) => keyOf(k1))
    .filter((key) => k1.waits(key) && !explained.has(key));
  const more = LAST_RESORT.filter((rule) => unexplained.includes(rule.factKey(k1)) && isOpen(rule));
  return [...asked, ...more].map((rule) => questionOf(rule, k1));
}

/*
 * What the return needs from this function: the filing info and facts it was
 * evaluated from (EvaluatedScenario), and the fact keys it waits for
 * (pendingInputs).
 */
export interface K1QuestionInputs {
  filingInfo: FilingInfo;
  facts: ReadonlyArray<{ key: string; value: unknown; category: string }>;
  pendingFacts: ReadonlyArray<string>;
  /* The evaluated lines, for partsNotHandled. */
  forms?: ReadonlyMap<string, EvaluatedForm>;
}

const CALIFORNIA_FORMS = ["form-540", "form-540nr"];

export function k1OpenQuestions(inputs: K1QuestionInputs): K1OpenQuestions[] {
  const { filingInfo: info, facts, pendingFacts } = inputs;
  const entities = info.passThroughEntities ?? [];
  const pending = new Set(pendingFacts);
  const joint = info.filingStatus === "married_filing_jointly";
  const files = (formId: string) => info.mustFile?.[formId]?.value === true;
  const limits = limitContextFrom(info);
  const held = (entity: PassThroughEntity) => ({ entity, holding: entity.holding ?? {} });
  const onThisReturn = entities.map(held);
  const caseOf = (entity: PassThroughEntity): K1Case => ({
    ...held(entity),
    onReturn: onThisReturn,
    joint,
    california: CALIFORNIA_FORMS.some(files),
    files,
    limits,
    businessCapitalGain: info.form461?.businessCapitalGain,
    k1MayOweNiit: info.k1MayOweNiit,
    waits: (key) => pending.has(key),
    valueOf: (key) => facts.find((fact) => fact.key === key)?.value,
    formWaits: (forms, key) =>
      forms.some((form) => info.missingInputs?.[form]?.includes(key) === true),
  });
  /* A fact of the whole return is asked once, with the first K-1 that raises it. */
  const askedOnce = new Set<string>();
  const once = (question: K1Question) => {
    if (question.fields[0] !== "whole_fact") return true;
    const text = `${question.factKey} ${question.question}`;
    const isNew = !askedOnce.has(text);
    askedOnce.add(text);
    return isNew;
  };
  const gapsAbout = k1GapReasons(inputs.forms ?? new Map(), entities, facts);
  const onReturn = routeEntities(entities, limits).map((routed) => ({
    entityId: k1EntityIdOf(routed.entity.key) ?? routed.entity.key,
    entityName: routed.entity.name,
    form: routed.entity.form,
    questions: questionsOf(caseOf(routed.entity), routed.kind === "unsupported", facts).filter(
      once,
    ),
    notHandled: reasonsOf(routed),
    partsNotHandled: routed.kind === "unsupported" ? [] : gapsAbout(routed.entity),
  }));
  return [...onReturn, ...offReturn(inputs, entities)].filter(
    ({ questions, notHandled, partsNotHandled }) =>
      questions.length + notHandled.length + partsNotHandled.length > 0,
  );
}

/*
 * A recorded K-1 that the return does not hold: a spouse's on a separate return,
 * which Schedule E waits for (items.ts spouseKeys), or one with a field of the
 * wrong type (malformedKeys).
 */
function offReturn(
  { facts, pendingFacts }: K1QuestionInputs,
  onReturn: ReadonlyArray<PassThroughEntity>,
): K1OpenQuestions[] {
  const held = new Set(onReturn.map((entity) => entity.key));
  const { k1s, malformedKeys } = readK1Facts(facts);
  const spouses = pendingFacts.filter((key) => isK1FactKey(key) && !held.has(key));
  return [...new Set([...spouses, ...malformedKeys])].map((key) => {
    const k1 = k1s.find((each) => each.key === key)?.value;
    const entityId = k1EntityIdOf(key) ?? key;
    const question: K1Question =
      k1 === undefined
        ? { factKey: key, fields: ["whole_fact"], question: UNREADABLE }
        : { factKey: makeK1HoldingFactKey(entityId), fields: ["owner"], question: SPOUSES };
    return {
      entityId,
      entityName: k1?.entityName ?? entityId,
      form: k1FormOfKey(key) as K1Form,
      questions: [question],
      notHandled: [],
      partsNotHandled: [],
    };
  });
}

const SPOUSES =
  "This K-1 is recorded as your spouse's, and you do not file together, so it belongs on your spouse's return and not on this one. Is it in your name after all?";
const UNREADABLE =
  "This K-1 was recorded with something that the return cannot read. Can you upload it again?";

const reasonsOf = (routed: RoutedEntity) => (routed.kind === "unsupported" ? routed.reasons : []);
