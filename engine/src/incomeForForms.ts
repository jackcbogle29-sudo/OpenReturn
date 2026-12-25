/*
 * The income facts as the forms read them. First every foreign-currency amount
 * in dollars (incomeInDollars.ts). Then every Form 1099-OID as the Form
 * 1099-INT boxes it means (facts/kinds/originalIssueDiscount.ts), so each form
 * that reads interest reads OID too. What those boxes cannot say is in `oid`.
 *
 * The OID to report is the printed OID less the acquisition premium of box 6,
 * a reduction that needs no election (usc-26-2025::sec::s1272::a-7), or the
 * figure the taxpayer gives (makeTaxableOidKey). A fact whose OID to report is not
 * known leaves its interest box out and is held as a foreign amount with no
 * rate is: it waits for an answer, which is a pending input
 * (waitsForExchangeRate), or it is a gap (exchangeRateGap).
 */

import {
  interestBoxesOf,
  isOidFactKey,
  isOidFigure,
  makeInterestFactKey,
  makeTaxableOidKey,
  OID_AS_PRINTED_KEY,
  oidAccountOf,
  oidKindOf,
  printedOid,
  type InterestBoxes,
  type OidFactValue,
} from "./facts/index.js";
import { incomeInDollars, type FactRow } from "./incomeInDollars.js";
import { atLeast, roundToPlaces, sum } from "./money.js";

/* What the forms read of a Form 1099-OID beside its Form 1099-INT boxes. */
export interface OidOnReturn {
  /* What Schedule B line 1 lists: the printed OID (none when it is negative), interest and market discount. */
  listed: number;
  /* The listed OID less the OID to report: Schedule B's OID Adjustment, negative when more is reported. */
  adjustment: number;
  /* Box 2: the interest that bond premium offsets. */
  statedInterest: number;
  /* Set while the OID to report is not known: it waits for an answer, or `gap` says why it cannot be figured. */
  held?: { gap?: string };
}

export interface OidAsInterest extends InterestBoxes {
  oid: OidOnReturn;
}

export const OID_KIND_GAP =
  "A Form 1099-OID has its OID in none, or in more than one, of box 1 (taxable), box 8 (U.S. Treasury) and box 11 (tax-exempt): each obligation has its own form (irs-1099int-inst-2025::sec::specific-instructions-for-form-2::b02), so its interest cannot be placed.";
export const OID_PREMIUM_GAP =
  "A Form 1099-OID has more acquisition premium (box 6) than OID, and the premium only reduces the OID (usc-26-2025::sec::s1272::a-7): the OID to report cannot be told from the form.";
export const OID_LOSS_GAP =
  "The OID to report on a bond is a negative amount larger than its other interest for the year: the excess is an ordinary loss, limited by the interest reported on the bond in earlier years (cfr-26-2025::sec::s1.1275-7::f-1-i; cfr-26-2025::sec::s1.1275-4::b-6-iii-B), which the engine does not have.";

const CENT_PLACES = 2;

type ValueOf = (key: string) => unknown;

/*
 * The OID to report on a taxable bond, or the answer it waits for. The bond's
 * own answer comes before the one for the whole return. A figure for another
 * printed OID, or an answer that is no figure, is asked for again and never left
 * out in silence; a form that prints no OID has nothing to ask.
 */
function taxableOid(
  key: string,
  form: OidFactValue,
  valueOf: ValueOf,
): { oid: number } | { asks: string } {
  const printed = printedOid(form);
  const net = { oid: sum(printed, -sum(form.box6)) };
  const own = valueOf(makeTaxableOidKey(key)) ?? undefined;
  if (isOidFigure(own) && own.printedOid === printed) return { oid: own.oid };
  if (own === "as_printed" || printed === 0) return net;
  const asPrinted = valueOf(OID_AS_PRINTED_KEY);
  if (own !== undefined || asPrinted === false) return { asks: makeTaxableOidKey(key) };
  return asPrinted === true ? net : { asks: OID_AS_PRINTED_KEY };
}

type ReportedOid = { oid: number } | { asks: string } | { gap: string };

/* The OID to report, the answer it waits for, or why it is a gap. */
function oidToReport(key: string, form: OidFactValue, valueOf: ValueOf): ReportedOid {
  const kind = oidKindOf(form);
  const printed = printedOid(form);
  const premium = sum(form.box6);
  if (kind === undefined) return { gap: OID_KIND_GAP };
  if (premium > atLeast(0, printed)) return { gap: OID_PREMIUM_GAP };
  return kind === "exempt" ? { oid: sum(printed, -premium) } : taxableOid(key, form, valueOf);
}

interface Bond {
  key: string;
  form: OidFactValue;
  reported: ReportedOid;
}

/* What a negative OID takes off beyond the other interest on the bond's own form. */
const shortfall = ({ form, reported }: Bond): number =>
  "oid" in reported ? atLeast(0, -sum(reported.oid, form.box2, form.box5)) : 0;

/*
 * A negative OID reduces the bond's other interest for the year, and the rest is
 * a loss (OID_LOSS_GAP). A Treasury form with no box 2 has that interest on the
 * account's Form 1099-INT: "you may report any qualified stated interest on
 * Treasury Inflation Protected Securities in box 3 of Form 1099-INT"
 * (irs-1099int-inst-2025::sec::box-2-other-periodic-interest::b01). The
 * account's bonds share that box, so what they take off it counts together.
 */
function losesMoreThanInterest(bond: Bond, bonds: Bond[], valueOf: ValueOf): boolean {
  if (shortfall(bond) === 0) return false;
  const account = oidAccountOf(bond.key);
  const onForm1099Int = ({ key, form }: Bond) =>
    oidAccountOf(key) === account && oidKindOf(form) === "treasury" && form.box2 === undefined;
  if (!onForm1099Int(bond)) return true;
  const form1099Int = valueOf(makeInterestFactKey(account)) as InterestBoxes | undefined;
  const left = sum(form1099Int?.box3, -sum(...bonds.filter(onForm1099Int).map(shortfall)));
  return roundToPlaces(left, CENT_PLACES) < 0;
}

function asInterest(form: OidFactValue, reported: ReportedOid): OidAsInterest {
  const oid = "oid" in reported ? reported.oid : undefined;
  const exempt = oidKindOf(form) === "exempt";
  const listedOid = exempt ? 0 : atLeast(0, printedOid(form));
  return {
    payerName: form.payerName,
    payerTin: form.payerTin,
    ...interestBoxesOf(form, oid),
    oid: {
      listed: sum(listedOid, exempt ? 0 : form.box2, form.box5),
      adjustment: exempt || oid === undefined ? 0 : sum(listedOid, -oid),
      statedInterest: sum(form.box2),
      held: oid === undefined ? { gap: "gap" in reported ? reported.gap : undefined } : undefined,
    },
  };
}

export interface FormFacts<Row extends FactRow> {
  /** The facts the forms read. */
  facts: Row[];
  /** What the income facts wait for, each a pending input: a fact with no exchange rate yet, a Form 1099-OID's answer. */
  waitingFor: string[];
}

export function incomeForForms<Row extends FactRow>(recorded: ReadonlyArray<Row>): FormFacts<Row> {
  const { facts: converted, waitingForRate } = incomeInDollars(recorded);
  if (!converted.some((row) => isOidFactKey(row.key)))
    return { facts: converted, waitingFor: waitingForRate };
  const facts = converted.filter((row) => row.value !== null || !isOidFactKey(row.key));
  const values = new Map(facts.map((row) => [row.key, row.value]));
  const valueOf = (key: string) => values.get(key);
  // A resolver may build its inputs again from facts already translated.
  const bonds = facts
    .map(({ key, value }) => ({ key, form: value as OidFactValue }))
    .filter(({ key, form }) => isOidFactKey(key) && !("oid" in form))
    .map(({ key, form }) => ({ key, form, reported: oidToReport(key, form, valueOf) }));
  const interest = new Map(
    bonds.map((bond) => {
      const loses = losesMoreThanInterest(bond, bonds, valueOf);
      return [bond.key, asInterest(bond.form, loses ? { gap: OID_LOSS_GAP } : bond.reported)];
    }),
  );
  const answers = bonds.flatMap(({ reported }) => ("asks" in reported ? [reported.asks] : []));
  return {
    facts: facts.map((row) => {
      const value = interest.get(row.key);
      return value === undefined ? row : { ...row, value };
    }),
    waitingFor: [...waitingForRate, ...new Set(answers)],
  };
}
