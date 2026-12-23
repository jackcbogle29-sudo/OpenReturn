/*
 * Who paid the taxpayer last year, held against this year's forms: the
 * checklist, and the changes about a source that is missing or paid far less.
 */

import {
  ageAtYearEnd,
  getDependentFacts,
  isBusinessPropertySaleFactKey,
  type BusinessPropertySaleFactValue,
} from "../facts/index.js";
import { formatDollars, sum, sumOrBlank } from "../money.js";
import { isSameStreet, isShortForm, sameWords, yearOverYearSlug } from "./payerNames.js";
import {
  TAX_ON_A_DOLLAR,
  UNKNOWN_STAKE,
  type Change,
  type ExpectedSource,
  type Note,
  type SourceFamily,
} from "./types.js";
import { added, dropped, einsDiffer, type LastYear, type Source, type ThisYear } from "./views.js";

/* A source of last year, with this year's when its form is in. */
export interface SourcePair {
  slug: string;
  last: Source;
  now?: Source;
}

/* A K-1, a rental or a business has many near-namesakes: a short form of its name is not enough. */
const EXACT_NAME: ReadonlySet<SourceFamily> = new Set(["k1", "rental", "business"]);

const isNamed = ({ family, words }: Source): boolean =>
  family === "rental" ? words.some((word) => /^\d/.test(word)) : words.length > 0;

const shortOf = (one: Source, other: Source): boolean =>
  !EXACT_NAME.has(one.family) && isShortForm(one.words, other.words);

/* From the surest match to the least sure. Two different EINs never match. */
const PASSES: ReadonlyArray<(last: Source, now: Source) => boolean> = [
  (last, now) => last.ein !== undefined && last.ein === now.ein,
  (last, now) => sameWords(last.words, now.words),
  (last, now) => last.family === "rental" && isSameStreet(last.words, now.words),
  shortOf,
  /* A masked copy prints no name or address: such a source is only counted. */
  (last, now) => EXACT_NAME.has(last.family) && !isNamed(last) && !isNamed(now),
  (last, now) => EXACT_NAME.has(last.family) && !(isNamed(last) && isNamed(now)),
];

/* One to one, within a family: a bank's Form 1099-INT and its mortgage do not match each other. */
export function matchSources(
  last: readonly Source[],
  now: readonly Source[],
): { pairs: SourcePair[]; fresh: Source[] } {
  const slugs = new Set<string>();
  const pairs = last.map((source): SourcePair => {
    let slug = yearOverYearSlug(source.family, source.name);
    while (slugs.has(`${source.family} ${slug}`)) slug += "-2";
    slugs.add(`${source.family} ${slug}`);
    return { slug, last: source };
  });
  const open = new Set(now);
  for (const matches of PASSES) {
    for (const pair of pairs.filter((candidate) => !candidate.now)) {
      pair.now = [...open].find(
        (source) =>
          source.family === pair.last.family &&
          !einsDiffer(pair.last, source) &&
          matches(pair.last, source),
      );
      if (pair.now) open.delete(pair.now);
    }
  }
  /* This year's forms can print one payer in two ways: a broker's Forms 1099-INT and 1099-DIV. */
  for (const extra of open) {
    const same = pairs.find(
      (pair) => pair.now?.family === extra.family && shortOf(pair.last, extra),
    );
    if (!same) continue;
    same.now = added(same.now!, extra);
    open.delete(extra);
  }
  return { pairs, fresh: [...open] };
}

const totalOf = ({ amounts }: Source): number | null =>
  sumOrBlank(...Object.values(amounts)) ?? null;

const PAID_FOR = { wages: "wages", retirement: "retirement payments", childcare: "child care" };

/* "First Prairie Bank ($1,840 of interest)", "the rental property 1200 Maple Ave". */
function inWords(source: Source): string {
  const { family, name, amounts } = source;
  if (family === "k1") return `${name} (a K-1)`;
  if (family === "rental") return `the rental property ${name}`;
  if (family === "business") return `the business ${name}`;
  const kinds = family === "investment" ? Object.keys(amounts).join(" and ") : PAID_FOR[family];
  const total = totalOf(source);
  return `${name} (${total === null ? kinds : `$${formatDollars(total)} of ${kinds}`})`;
}

/* Short-term interest rates fell about a fifth from 2024 to 2025: half is a missing account. */
const FELL = { share: 0.5, floor: 300 };

const fellChanges = (id: string, { last, now }: SourcePair): Change[] =>
  (["interest", "dividends"] as const).flatMap((kind): Change[] => {
    const [prior, current] = [last.amounts[kind] ?? 0, now?.amounts[kind] ?? 0];
    if (!dropped(prior, current, FELL)) return [];
    const amounts = `$${formatDollars(prior)} last year, $${formatDollars(current)} this year`;
    return [
      {
        id: `${id}.${kind}_fell`,
        ask: `${last.name}'s ${kind} (${amounts})`,
        prior,
        current,
        when: "settled",
        stake: (prior - current) * TAX_ON_A_DOLLAR,
        group: "forms",
      },
    ];
  });

/* A payer must send a form from $10 of interest or dividends, so a $15 account can end with none. */
const SMALL_ACCOUNT = 20;
const CARE_ENDS_AT = 13;

/* Why this year has no form from a source, when something on file explains it. */
interface Reason {
  why: string;
  note?: string;
}
const SOLD: Reason = { why: "A sale is on file." };
const SMALL: Reason = { why: "A payer sends no form under $10.", note: "note.small_source" };
const NEW_JOB: Reason = {
  why: "A new employer's W-2 is in, and wages did not fall.",
  note: "note.job_change",
};

function explained(
  gone: Source,
  last: LastYear,
  now: ThisYear,
  newJob: boolean,
): Reason | undefined {
  const { family } = gone;
  if (gone.endedLastYear) return { why: `The ${last.year} K-1 was the final one.` };
  if (family === "investment" && (totalOf(gone) ?? SMALL_ACCOUNT) < SMALL_ACCOUNT) return SMALL;
  if (family === "wages" && newJob) return NEW_JOB;
  if (family === "retirement") {
    const taxable = sum(last.form1040?.lines.line4b, last.form1040?.lines.line5b);
    if (taxable < SMALL_ACCOUNT) return { why: `None of it was taxable in ${last.year}.` };
  }
  if (family === "childcare") {
    const dependents = getDependentFacts(now.scenario.facts).map(({ dependent }) => dependent);
    const noneLeft = dependents.every(
      ({ dob, permanentlyDisabled }) =>
        !permanentlyDisabled && (ageAtYearEnd(dob, last.year) ?? 0) >= CARE_ENDS_AT,
    );
    const hadSome = dependents.length > 0 || (last.form1040?.dependents ?? []).length > 0;
    if (noneLeft && hadSome) {
      return { why: `No dependent on this return was under ${CARE_ENDS_AT} in ${last.year + 1}.` };
    }
  }
  return undefined;
}

export interface ComparedSources {
  checklist: ExpectedSource[];
  changes: Change[];
  notes: Note[];
  pairs: SourcePair[];
  /* This year's payers that last year's return does not have. */
  fresh: Source[];
  /* The kinds of source with one gone: that explains a line that fell. */
  gone: ReadonlySet<SourceFamily>;
}

const wagesOf = (sources: readonly Source[]): number =>
  sum(...sources.filter(({ family }) => family === "wages").map(totalOf));

/* Each explains one rental that is gone. A business sells equipment and goes on. */
const buildingsSold = ({ scenario }: ThisYear): number =>
  scenario.facts.filter(
    ({ key, value }) =>
      isBusinessPropertySaleFactKey(key) &&
      (value as BusinessPropertySaleFactValue).kind === "section_1250",
  ).length;

function missingForm(id: string, gone: Source): Change {
  const amount = totalOf(gone);
  return {
    id,
    ask: inWords(gone),
    prior: amount,
    current: null,
    when: "settled",
    stake: amount === null ? UNKNOWN_STAKE : amount * TAX_ON_A_DOLLAR,
    group: gone.family === "rental" || gone.family === "business" ? "activities" : "forms",
  };
}

export function compareSources(last: LastYear, now: ThisYear): ComparedSources {
  const { pairs, fresh } = matchSources(last.sources, now.sources);
  const newJob =
    fresh.some(({ family }) => family === "wages") && wagesOf(now.sources) >= wagesOf(last.sources);
  let unmatchedSales = buildingsSold(now);

  const checklist: ExpectedSource[] = [];
  const changes: Change[] = [];
  const gone = new Set<SourceFamily>();
  const noted = new Map<string, string[]>();
  for (const pair of pairs) {
    const { family, name } = pair.last;
    const id = `form.${family}.${pair.slug}`;
    const amount = totalOf(pair.last);
    const entry = { id, family, name: name || null, amount, matchedTo: null, why: null };
    if (pair.now) {
      checklist.push({ ...entry, status: "in", matchedTo: pair.now.name || null });
      changes.push(...fellChanges(id, pair));
      continue;
    }
    const isSold = family === "rental" && unmatchedSales-- > 0;
    const reason = isSold ? SOLD : explained(pair.last, last, now, newJob);
    if (reason !== SMALL) gone.add(family);
    if (reason) {
      checklist.push({ ...entry, status: "not_expected", why: reason.why });
      if (reason.note) {
        const text = [...(noted.get(reason.note) ?? []), `${inWords(pair.last)}: ${reason.why}`];
        noted.set(reason.note, text);
      }
      continue;
    }
    checklist.push({ ...entry, status: "waiting" });
    changes.push(missingForm(id, pair.last));
  }
  const k1s = now.sources.filter(({ family }) => family === "k1");
  const isK1Row = ({ family, words }: Source) =>
    family === "investment" && k1s.some((k1) => sameWords(k1.words, words));
  return {
    checklist,
    changes,
    notes: [...noted].map(([id, texts]) => ({ id, text: texts.join(" ") })),
    pairs,
    fresh: fresh.filter((source) => source.name && !isK1Row(source)),
    gone,
  };
}
