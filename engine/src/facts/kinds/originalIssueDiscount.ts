import { atLeast, sum } from "../../money.js";
import type { InterestBoxes } from "./interest.js";

/*
 * A Form 1099-OID as printed. One fact for each form: the payer sends "a
 * separate Form 1099-OID for each obligation"
 * (irs-1099int-inst-2025::sec::specific-instructions-for-form-2::b02), and a
 * broker's statement lists them as detail rows. The forms never read these
 * boxes: incomeForForms.ts turns each fact into Form 1099-INT boxes first.
 */
export interface OidBoxes {
  box1?: number; // OID for the year on a taxable bond
  box2?: number; // Other periodic interest on the same bond
  box3?: number; // Early withdrawal penalty (not taken off boxes 1 and 2)
  box4?: number; // Federal income tax withheld
  box5?: number; // Market discount (taxable interest, on a tax-exempt bond too)
  box6?: number; // Acquisition premium that reduces the OID; blank when the payer took it off already
  box8?: number; // OID on a U.S. Treasury obligation; a deflation adjustment is negative
  box9?: number; // Investment expenses (part of box 2, not deductible)
  box10?: number; // Bond premium that reduces box 2
  box11?: number; // Tax-exempt OID
  box12?: string; // State
  box13?: string; // State identification number
  box14?: number; // State tax withheld
}

export interface OidFactValue extends OidBoxes {
  payerName: string;
  payerTin?: string;
  /* Box 7: the CUSIP number, or the issuer, the rate and the year of maturity, or both. */
  cusip?: string;
  description?: string;
}

/*
 * Category "investment_income", a boolean: every taxable Form 1099-OID prints
 * the OID to report. It may not: a payer figures a noncovered security's OID
 * "as if any holder of the obligation were the original holder"
 * (cfr-26-2025::sec::s1.6049-5::f-p2), and "You must refigure OID shown on the
 * Form 1099-OID you receive for a stripped bond"
 * (irs-pub-550-2025::sec::stripped-bonds-and-coupons::b04). Asked when box 1 or
 * box 8 has an amount.
 * Question: "Is any of these bonds one of the following? A Treasury STRIPS or
 * another bond or coupon sold separately; a bond marked noncovered that you
 * bought from another investor, not when it was issued; or a contingent
 * payment note that paid more or less in 2025 than its projected amount."
 * None: true. Any: false.
 */
export const OID_AS_PRINTED_KEY = "interest.oid_as_printed";

const OID_KEY_RE = /^account\.([^.]+)\.oid\.[^.]+$/;

export const makeOidFactKey = (accountSlug: string, bondId: string): string =>
  `account.${accountSlug}.oid.${bondId}`;

export const isOidFactKey = (key: string): boolean => OID_KEY_RE.test(key);

/* The account of a Form 1099-OID's key. */
export const oidAccountOf = (key: string): string => OID_KEY_RE.exec(key)?.[1] ?? "";

/*
 * Category "investment_income": the OID to report for one taxable bond. Asked
 * for each when OID_AS_PRINTED_KEY is false; once given, it counts whatever
 * that answer is.
 */
export const makeTaxableOidKey = (oidFactKey: string): string => `${oidFactKey}${TAXABLE_OID}`;

export const isTaxableOidKey = (key: string): boolean =>
  key.endsWith(TAXABLE_OID) && isOidFactKey(key.slice(0, -TAXABLE_OID.length));

const TAXABLE_OID = ".taxable_oid";

/*
 * A bond's OID that someone gives under Publication 1212, after any acquisition
 * premium, with the printed OID it was given for. When a corrected form prints
 * another OID, the figure no longer counts and is asked for again.
 */
export interface OidFigure {
  oid: number;
  printedOid: number;
}

/* "as_printed": the printed OID less box 6, which the engine takes from the form on file. */
export type TaxableOid = "as_printed" | OidFigure;

export function isOidFigure(answer: unknown): answer is OidFigure {
  const figure = answer as Partial<OidFigure> | null | undefined;
  return typeof figure?.oid === "number" && typeof figure.printedOid === "number";
}

export const isTaxableOid = (answer: unknown): answer is TaxableOid =>
  answer === "as_printed" || isOidFigure(answer);

/* The box that holds the OID says what the bond's interest is. */
const KIND_OF_BOX = { box1: "taxable", box8: "treasury", box11: "exempt" } as const;
type OidBox = keyof typeof KIND_OF_BOX;
export type OidKind = (typeof KIND_OF_BOX)[OidBox];

/*
 * The kind of the one OID box with an amount, or of the only one given when it
 * is 0. Undefined when the form does not say: no OID box, or amounts in two,
 * which no single obligation has.
 */
export function oidKindOf(boxes: OidBoxes): OidKind | undefined {
  const given = (Object.keys(KIND_OF_BOX) as OidBox[]).filter((box) => boxes[box] !== undefined);
  const amounts = given.filter((box) => boxes[box] !== 0);
  const [box, ...others] = amounts.length > 0 ? amounts : given;
  return box === undefined || others.length > 0 ? undefined : KIND_OF_BOX[box];
}

/* The OID as printed, in whichever box it is. */
export const printedOid = (boxes: OidBoxes): number => sum(boxes.box1, boxes.box8, boxes.box11);

/*
 * The form's amounts as Form 1099-INT boxes, with `oid` the OID to report.
 * Box 2 goes with the OID: "If there is an amount in both boxes 2 and 8, the
 * amount in box 2 is interest on a U.S. Treasury obligation", and with box 11
 * it is tax-exempt (Form 1099-OID, Instructions for Recipient, box 2). A
 * tax-exempt bond's premium comes off box 2 here, never below 0
 * (irs-1040sb-inst-2025::sec::line-1::b05; cfr-26-2025::sec::s1.171-2::a-4-ii);
 * a taxable bond's needs the section 171 election (schedule-b/bondPremium.ts).
 * The interest box is undefined while the OID is not known, and all three are
 * when the kind is not; a box of another kind is 0.
 */
export function interestBoxesOf(
  boxes: OidBoxes,
  oid: number | undefined,
): Omit<InterestBoxes, "payerName" | "payerTin"> {
  const kind = oidKindOf(boxes);
  const stated = kind === "exempt" ? atLeast(0, sum(boxes.box2, -sum(boxes.box10))) : boxes.box2;
  const interestOf = (each: OidKind) => {
    if (kind !== undefined && kind !== each) return 0;
    return kind === undefined || oid === undefined ? undefined : sum(oid, stated);
  };
  return {
    box1: interestOf("taxable"),
    box2: boxes.box3,
    box3: interestOf("treasury"),
    box4: boxes.box4,
    box8: interestOf("exempt"),
    box10: boxes.box5,
    box11: kind === "taxable" ? boxes.box10 : undefined,
    box12: kind === "treasury" ? boxes.box10 : undefined,
    box15: boxes.box12,
    box16: boxes.box13,
    box17: boxes.box14,
  };
}
