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
import { HALVED, WAGES_FELL } from "./lines.js";
import { addressWords, isSameStreet, isShortForm, yearOverYearSlug } from "./payerNames.js";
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
  sameName,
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

/* Two different EINs are two payers here: "Keene" can be a bank and its broker. */
const shortOf = (one: Source, other: Source): boolean =>
  !EXACT_NAME.has(one.family) && !einsDiffer(one, other) && isShortForm(one.words, other.words);

/* A page with no name on it is matched by what it is. The first three digits of a business code say that. */
const canBeCounted = ({ family, code }: Source, now: Source): boolean =>
  EXACT_NAME.has(family) && (!code || !now.code || code.slice(0, 3) === now.code.slice(0, 3));

/*
 * From the surest match to the least sure. The whole name is enough when the EIN
 * is another one: an employer reorganizes, a fund changes its paying agent, and a
 * digit is misread.
 */
const PASSES: ReadonlyArray<(last: Source, now: Source) => boolean> = [
  (last, now) => last.ein !== undefined && last.ein === now.ein,
  (last, now) => !einsDiffer(last, now) && sameName(last, now),
  sameName,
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
        (source) => source.family === pair.last.family && matches(pair.last, source),
      );
      if (pair.now) open.delete(pair.now);
    }
  }
  /* This year's forms can print one payer in two ways, or with two EINs. */
  for (const extra of open) {
    const same = pairs.find(
      ({ last: payer, now: form }) =>
        form?.family === extra.family && (sameName(payer, extra) || shortOf(payer, extra)),
    );
    if (!same) continue;
    same.now = added(same.now!, extra);
    open.delete(extra);
  }
  /* A K-1's row of Schedule B is no new payer. */
  const k1s = now.filter(({ family }) => family === "k1");
  const isK1Row = (source: Source) =>
    source.family === "investment" && k1s.some((k1) => sameName(k1, source));
  const fresh = [...open].filter((source) => source.name && !isK1Row(source));
  return { pairs, fresh };
}

function totalOf({ amounts }: Source): number | null {
  const all = Object.values(amounts).flat();
  return all.length > 0 ? sum(...all) : null;
}

const PAID_FOR = { wages: "wages", retirement: "retirement payments", childcare: "child care" };

/* The line that an amount is part of. A Form 1099-R can pay more than its taxable line. */
const PART_OF: Readonly<Record<string, "line1z" | "line2b" | "line3b">> = {
  "wages.other": "line1z",
  "investment.interest": "line2b",
  "investment.dividends": "line3b",
};
const ROUNDING = 20;

/* An amount that is more than its line was misread. */
const isBelieved = ({ lines }: LastYear, { family, amounts }: Source): boolean =>
  Object.entries(amounts).every(([kind, paid]) => {
    const line = PART_OF[`${family}.${kind}`];
    return line === undefined || sum(...paid) <= (lines[line] ?? Infinity) + ROUNDING;
  });

/* "First Prairie Bank ($1,840 of interest)", "the rental property 1200 Maple Ave". */
function inWords(one: Source, total: number | null): string {
  const { family, name, words, amounts, isUnnamed } = one;
  if (family === "k1") return isUnnamed ? "a K-1" : `${name} (a K-1)`;
  if (family === "rental") {
    if (!isUnnamed) return `the rental property ${name}`;
    /* An oil lease has a name and no house number. "Royalty" alone names none. */
    return words.length > 1 ? `the property ${name}` : "a rental property";
  }
  if (family === "business") return name ? `the business ${name}` : "a business";
  const kinds = family === "investment" ? Object.keys(amounts).join(" and ") : PAID_FOR[family];
  return `${name} (${total === null ? kinds : `${dollars(total)} of ${kinds}`})`;
}

/* What can fall while the payer is in: the amount, its name, and the end of the id. */
interface CanFall {
  kind: AmountKind;
  what: string;
  idEnd: string;
  drop: Drop;
  /* With fewer forms than last year. */
  fewerForms: Drop;
  /* A form of last year's payer is owed whatever a new employer paid. */
  isOwedAnyway?: boolean;
}
/* More is gone than interest rates explain. */
const A_THIRD: Drop = { share: 0.3, floor: 300 };
const CAN_FALL: Partial<Record<SourceFamily, CanFall[]>> = {
  investment: (["interest", "dividends"] as const).map((kind) => ({
    kind,
    what: kind,
    idEnd: `${kind}_fell`,
    drop: HALVED,
    fewerForms: A_THIRD,
  })),
  retirement: [
    {
      kind: "other",
      what: PAID_FOR.retirement,
      idEnd: "fell",
      drop: HALVED,
      fewerForms: A_THIRD,
    },
  ],
  wages: [
    {
      kind: "other",
      what: PAID_FOR.wages,
      idEnd: "fell",
      drop: WAGES_FELL,
      fewerForms: { share: 0, floor: 1000 },
      isOwedAnyway: true,
    },
  ],
};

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
  (CAN_FALL[last.family] ?? []).flatMap((rule) => {
    const { kind, what, idEnd } = rule;
    const [before, after] = [last.amounts[kind] ?? [], now?.amounts[kind] ?? []];
    const [prior, current] = [sum(...before), sum(...after)];
    const isFewer = before.length > after.length;
    const elsewhere = fresh
      .filter(({ family }) => family === last.family && !(isFewer && rule.isOwedAnyway))
      .flatMap(({ amounts }) => amounts[kind] ?? []);
    const drop = isFewer ? rule.fewerForms : rule.drop;
    if (!dropped(prior, current + sum(...elsewhere), drop)) return [];
    const forms = isFewer && after.length > 0 ? ` on ${before.length} forms` : "";
    const amounts = `${dollars(prior)} of ${what}${forms} in ${year}, ${dollars(current)} in ${year + 1}`;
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
const SMALL: Reason = {
  why: "A payer need not send a form under $10. Any interest is still income.",
  note: "note.small_source",
};

function explained(gone: Source, last: LastYear, now: ThisYear): Reason | undefined {
  const { family } = gone;
  /* Nobody is asked about a job that may have been the late spouse's. */
  if (family === "wages" && last.filers === "widowed") {
    return { why: `The ${last.year} return was joint, so it may have been your spouse's job.` };
  }
  if (gone.endedLastYear) return { why: `The ${last.year} K-1 was the final one.` };
  if (family === "investment" && (totalOf(gone) ?? SMALL_ACCOUNT) < SMALL_ACCOUNT) return SMALL;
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
  /* The kinds of source with one gone, and "wages.fell": that explains a line that fell. */
  gone: ReadonlySet<string>;
}

/* Which rental a sale explains: the one that it names, or else any building, or one with no address. */
const SALE_FITS: ReadonlyArray<(sold: readonly string[], gone: Source) => boolean> = [
  (sold, { words }) => isSameStreet(sold, words),
  (_sold, { isUnnamed }) => !isUnnamed,
  () => true,
];

/* The rentals that are gone and sold: each sale of a building explains one. A business sells equipment and goes on. */
function soldRentals(
  pairs: readonly SourcePair[],
  { scenario, sources }: ThisYear,
): ReadonlySet<Source> {
  const gone = pairs.flatMap(({ last, now }) => (last.family === "rental" && !now ? [last] : []));
  const kept = sources.filter(({ family }) => family === "rental");
  let sales = scenario.facts
    .filter(({ key }) => isBusinessPropertySaleFactKey(key))
    .map(({ value }) => value as BusinessPropertySaleFactValue)
    .filter(({ kind }) => kind === "section_1250")
    .map(({ description = "" }) => addressWords(description))
    /* A rental sold during the year is still on file for its months: its sale explains no other. */
    .filter((sale) => !kept.some(({ words }) => isSameStreet(sale, words)));
  const sold = new Set<Source>();
  for (const fits of SALE_FITS) {
    sales = sales.filter((sale) => {
      const rental = gone.find((one) => !sold.has(one) && fits(sale, one));
      if (rental) sold.add(rental);
      return !rental;
    });
  }
  return sold;
}

/* isRead: last year's lines add up, so its amounts are told and compared. */
export function compareSources(last: LastYear, now: ThisYear, isRead: boolean): ComparedSources {
  const { pairs, fresh } = matchSources(last.sources, now.sources);
  const sold = soldRentals(pairs, now);

  const checklist: ExpectedSource[] = [];
  const changes: Change[] = [];
  const gone = new Set<string>(last.filers === "widowed" ? ["wages"] : []);
  const noted = new Map<string, string[]>();
  for (const pair of pairs) {
    const { family, name } = pair.last;
    const id = `form.${family}.${pair.slug}`;
    const isKnown = isRead && isBelieved(last, pair.last);
    const prior = isKnown ? totalOf(pair.last) : null;
    const entry = { id, family, name: name || null, amount: prior, matchedTo: null, why: null };
    if (pair.now) {
      checklist.push({ ...entry, status: "in", matchedTo: pair.now.name || null });
      /* An account that the two divided pays each of them less, and no form of it is missing. */
      const fell = isKnown && !last.isSplit ? fellChanges(id, pair, fresh, last.year) : [];
      changes.push(...fell);
      if (fell.length > 0) gone.add(`${family}.fell`);
      continue;
    }
    const reason = sold.has(pair.last) ? SOLD : explained(pair.last, last, now);
    if (reason !== SMALL) gone.add(family);
    const ask = inWords(pair.last, prior);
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
