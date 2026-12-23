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
import { sum } from "../money.js";
import { HALVED } from "./lines.js";
import { isSameStreet, isShortForm, sameWords, yearOverYearSlug } from "./payerNames.js";
import {
  changeOf,
  dollars,
  type Change,
  type ExpectedSource,
  type Note,
  type SourceFamily,
} from "./types.js";
import {
  added,
  dropped,
  einsDiffer,
  type AmountKind,
  type Drop,
  type LastYear,
  type Source,
  type ThisYear,
} from "./views.js";

/* A source of last year, with this year's when its form is in. */
export interface SourcePair {
  slug: string;
  last: Source;
  now?: Source;
}

/* A K-1, a rental or a business has many near-namesakes: a short form of its name is not enough. */
const EXACT_NAME: ReadonlySet<SourceFamily> = new Set(["k1", "rental", "business"]);

const shortOf = (one: Source, other: Source): boolean =>
  !EXACT_NAME.has(one.family) && isShortForm(one.words, other.words);

/* A page with no name on it is matched by what it is. The first three digits of a business code say that. */
const canBeCounted = ({ family, code }: Source, now: Source): boolean =>
  EXACT_NAME.has(family) && (!code || !now.code || code.slice(0, 3) === now.code.slice(0, 3));

/* From the surest match to the least sure. Two different EINs never match. */
const PASSES: ReadonlyArray<(last: Source, now: Source) => boolean> = [
  (last, now) => last.ein !== undefined && last.ein === now.ein,
  (last, now) => sameWords(last.words, now.words),
  (last, now) => last.family === "rental" && isSameStreet(last.words, now.words),
  shortOf,
  (last, now) => last.isUnnamed && now.isUnnamed && canBeCounted(last, now),
  (last, now) => (last.isUnnamed || now.isUnnamed) && canBeCounted(last, now),
];

/* One to one, within a family: a bank's Form 1099-INT and its mortgage do not match each other. */
function matchSources(
  last: readonly Source[],
  now: readonly Source[],
): { pairs: SourcePair[]; fresh: Source[] } {
  const taken = new Set<string>();
  const pairs = last.map((source): SourcePair => {
    let slug = yearOverYearSlug(source.family, source.name);
    while (taken.has(`${source.family} ${slug}`)) slug += "-2";
    taken.add(`${source.family} ${slug}`);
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

function totalOf({ amounts }: Source): number | null {
  const all = Object.values(amounts).flat();
  return all.length > 0 ? sum(...all) : null;
}

const PAID_FOR = { wages: "wages", retirement: "retirement payments", childcare: "child care" };

/* "First Prairie Bank ($1,840 of interest)", "the rental property 1200 Maple Ave". */
function inWords(source: Source): string {
  const { family, name, amounts, isUnnamed } = source;
  if (family === "k1") return isUnnamed ? "a K-1" : `${name} (a K-1)`;
  if (family === "rental") return isUnnamed ? "a rental property" : `the rental property ${name}`;
  if (family === "business") return name ? `the business ${name}` : "a business";
  const kinds = family === "investment" ? Object.keys(amounts).join(" and ") : PAID_FOR[family];
  const total = totalOf(source);
  return `${name} (${total === null ? kinds : `${dollars(total)} of ${kinds}`})`;
}

/* What can fall by half while the payer is in: the amount, its name, and the end of the id. */
const CAN_FALL: Partial<Record<SourceFamily, Array<[AmountKind, what: string, idEnd: string]>>> = {
  investment: [
    ["interest", "interest", "interest_fell"],
    ["dividends", "dividends", "dividends_fell"],
  ],
  retirement: [["other", PAID_FOR.retirement, "fell"]],
  wages: [["other", PAID_FOR.wages, "fell"]],
};

/* Fewer forms than last year, and more is gone than interest rates explain. */
const FEWER_FORMS: Drop = { share: 0.3, floor: 300 };

/*
 * A second form of a payer can be missing: another account, or the spouse's W-2 from one employer.
 * Not when a new payer makes up for it: the job changed during the year, or the account moved.
 */
const fellChanges = (
  id: string,
  { last, now }: SourcePair,
  fresh: readonly Source[],
  year: number,
): Change[] =>
  (CAN_FALL[last.family] ?? []).flatMap(([kind, what, idEnd]) => {
    const [before, after] = [last.amounts[kind] ?? [], now?.amounts[kind] ?? []];
    const [prior, current] = [sum(...before), sum(...after)];
    const elsewhere = fresh
      .filter(({ family }) => family === last.family)
      .flatMap(({ amounts }) => amounts[kind] ?? []);
    const drop = before.length > after.length ? FEWER_FORMS : HALVED;
    if (!dropped(prior, current + sum(...elsewhere), drop)) return [];
    const amounts = `${dollars(prior)} of ${what} in ${year}, ${dollars(current)} in ${year + 1}`;
    const ask = `${last.name} (${amounts})`;
    return [changeOf(`${id}.${idEnd}`, ask, { prior, current, group: "forms" })];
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

function explained(gone: Source, last: LastYear, now: ThisYear, newJob: boolean) {
  const { family } = gone;
  if (gone.endedLastYear) return { why: `The ${last.year} K-1 was the final one.` };
  if (family === "investment" && (totalOf(gone) ?? SMALL_ACCOUNT) < SMALL_ACCOUNT) return SMALL;
  if (family === "wages" && newJob) return NEW_JOB;
  if (family === "retirement" && sum(last.lines.line4b, last.lines.line5b) < SMALL_ACCOUNT) {
    return { why: `None of it was taxable in ${last.year}.` };
  }
  if (family === "childcare") {
    const dependents = getDependentFacts(now.scenario.facts).map(({ dependent }) => dependent);
    const noneLeft = dependents.every(
      ({ dob, permanentlyDisabled }) =>
        !permanentlyDisabled && (ageAtYearEnd(dob, last.year) ?? 0) >= CARE_ENDS_AT,
    );
    const hadSome = dependents.length > 0 || (last.form1040.dependents ?? []).length > 0;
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

/* isSplitYear: an account that the two divided pays each of them less, and no form of it is missing. */
export function compareSources(
  last: LastYear,
  now: ThisYear,
  isSplitYear: boolean,
): ComparedSources {
  const { pairs, fresh: unmatched } = matchSources(last.sources, now.sources);
  const k1s = now.sources.filter(({ family }) => family === "k1");
  const isK1Row = ({ family, words }: Source) =>
    family === "investment" && k1s.some((k1) => sameWords(k1.words, words));
  const fresh = unmatched.filter((source) => source.name && !isK1Row(source));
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
    const prior = totalOf(pair.last);
    const entry = { id, family, name: name || null, amount: prior, matchedTo: null, why: null };
    if (pair.now) {
      checklist.push({ ...entry, status: "in", matchedTo: pair.now.name || null });
      if (!isSplitYear) changes.push(...fellChanges(id, pair, fresh, last.year));
      continue;
    }
    const isSold = family === "rental" && unmatchedSales-- > 0;
    const reason: Reason | undefined = isSold ? SOLD : explained(pair.last, last, now, newJob);
    if (reason !== SMALL) gone.add(family);
    const ask = inWords(pair.last);
    if (reason) {
      checklist.push({ ...entry, status: "not_expected", why: reason.why });
      const { note, why } = reason;
      if (note) noted.set(note, [...(noted.get(note) ?? []), `${ask}: ${why}`]);
      continue;
    }
    checklist.push({ ...entry, status: "waiting" });
    const group = family === "rental" || family === "business" ? "activities" : "forms";
    changes.push(changeOf(id, ask, { prior, group }));
  }
  return {
    checklist,
    changes,
    notes: [...noted].map(([id, texts]) => ({ id, text: texts.join(" ") })),
    pairs,
    fresh,
    gone,
  };
}
