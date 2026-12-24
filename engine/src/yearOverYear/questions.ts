/* The words of the questions that hold several changes of one cause. */

import { isSplit, type FilersChange } from "../worksheets/priorYear/index.js";
import { listed, type Change } from "./types.js";
import type { Source } from "./views.js";

/* What a question says beside its changes. */
export interface Asking {
  /* The year of this return. */
  year: number;
  /* This year's payers that last year's return does not have. */
  fresh: readonly Source[];
  /* How last year's filers became this year's. */
  filers: FilersChange;
}

const inWords = (changes: readonly Change[]) => listed(changes.map(({ ask }) => ask));

/* "For each one, is a form still coming?" */
const forEach = (changes: readonly Change[], question: string): string =>
  changes.length > 1
    ? `For each one, ${question}`
    : question.charAt(0).toUpperCase() + question.slice(1);

/*
 * A payer that ended during the year still owes a form for its part of it, so
 * the question is whether it paid anything, not whether it ended. A partner gets
 * a K-1 paid or not, and nobody sends a form for day care.
 */
function askAboutForms(changes: readonly Change[], { year, fresh, filers }: Asking): string {
  const isOf = (family: string) => (change: Change) => change.id.startsWith(`form.${family}.`);
  const missing = changes.filter(({ current }) => current === null);
  const fell = changes.filter(({ current }) => current !== null);
  const isEmployee = ({ id }: Change) => id === "household.employee";
  const k1s = missing.filter(isOf("k1"));
  const care = missing.filter((change) => isOf("childcare")(change) || isEmployee(change));
  const payers = missing.filter((change) => !k1s.includes(change) && !care.includes(change));
  /* A renamed bank or a moved account: the new name may answer the question. */
  const replacing = fresh.filter(({ family }) => payers.some(isOf(family)));
  const isNew =
    replacing.length > 0 ? ` (new in ${year}: ${listed(replacing.map(({ name }) => name))})` : "";
  const lastReturn = `Your ${year - 1} return had`;
  const sentences = [
    payers.length > 0 && [
      `${lastReturn} ${inWords(payers)}, and no ${year} form from them is here${isNew}.`,
      forEach(payers, `did they pay you anything in ${year}, even for part of the year?`),
    ],
    k1s.length > 0 && [
      `${lastReturn} ${inWords(k1s)}, and none for ${year} is here.`,
      forEach(k1s, `did you still have a share in it in ${year}?`),
    ],
    care.length > 0 && [
      `In ${year - 1} you paid ${inWords(care)}, and nothing is here for ${year}.`,
      care.some(isEmployee)
        ? `Did you pay anyone for such work in ${year}?`
        : `Did you pay ${care.length > 1 ? "any of them" : "them"} in ${year}?`,
    ],
    fell.length > 0 && [
      `The ${year} forms from ${inWords(fell)} show less than in ${year - 1}.`,
      forEach(fell, "is there another form from them?"),
    ],
    isSplit(filers) && [
      "That return was joint, so say if any of this was " +
        `${filers === "widowed" ? "your late spouse's" : "the other spouse's"} and not yours.`,
    ],
  ];
  return sentences.flatMap((part) => part || []).join(" ");
}

/* A sale during the year, and the income before it, belong on this return. An oil lease is not rented out. */
function howItEnded(changes: readonly Change[]): string {
  const isRental = ({ id }: Change) => id.startsWith("form.rental.");
  if (changes.every(isRental)) return "did you sell it or stop getting income from it, and when?";
  if (changes.some(isRental))
    return "did you sell it, close it or stop getting income from it, and when?";
  return "did you close or sell it, and when?";
}

/* One question for the changes of one cause. */
export function questionFor(changes: readonly Change[], asking: Asking): string {
  const [{ group, ask }] = changes as [Change];
  const lastReturn = `Your ${asking.year - 1} return`;
  switch (group) {
    case "forms":
      return askAboutForms(changes, asking);
    case "lines":
      return (
        `${changes.length > 1 ? "These are" : "This is"} on your joint ${asking.year - 1} return and ` +
        `not on this one: ${inWords(changes)}. Did you have any of it in ${asking.year}, ` +
        `yourself${asking.filers === "widowed" ? " or as a surviving spouse" : ""}?`
      );
    case "activities":
      return (
        `${lastReturn} had ${inWords(changes)}, and this one does not. ` +
        `${forEach(changes, howItEnded(changes))} Or is it still to be added?`
      );
    case "dependents":
      return (
        `${lastReturn} listed ${inWords(changes)} as ${changes.length > 1 ? "dependents" : "a dependent"}, ` +
        "and this one does not. What changed? A child away at college can still count."
      );
    case "carryovers":
      return `${lastReturn} and your answers give different amounts for ${inWords(changes)}. ${forEach(changes, "which is right?")}`;
    case undefined:
      return ask;
  }
}
