import { ingest1099Oid } from "../tools/ingest/ingest1099Oid";
import { topicSkill } from "./topicSkill";

export const form1099OidSkill = topicSkill({
  name: "form-1099-oid",
  description:
    "A Form 1099-OID (original issue discount), alone or as the OID pages of a broker statement: zero coupon bonds, Treasury STRIPS and inflation-protected bonds (TIPS), long-term CDs. Also when `pendingFacts` lists `interest.oid_as_printed`, a key that ends in `.taxable_oid`, `ca_540.schedule_ca.addition.2b` or `amt.private_activity_bond_oid`.",
  tools: { ingest1099Oid },
  instructions: `- **1099-OID** → \`ingest-1099-oid\`, one entry in \`bonds\` for each bond on the detail pages, never the summary totals, with every lot of one bond in the same call. On a consolidated statement, pass the same \`payer\` and \`accountSlug\` as for its other forms. Copy the boxes as printed and subtract nothing: the return takes the premium of boxes 6 and 10 off itself. Each bond has its OID in one box: 1 (taxable), 8 (U.S. Treasury) or 11 (tax-exempt). When the statement puts a bond's interest on its 1099-INT, leave box 2 out, or it counts twice. When the result lists a bond in \`replaced\`, check that it is a correction and not a second lot.
- **Is the printed OID right?** The form says that it may not be. When \`pendingFacts\` lists \`interest.oid_as_printed\`, look at the detail pages, then ask one question about the taxable bonds. Is any of them:
  1. a STRIPS, or another bond or coupon that was split from the rest of its bond (the description says STRIPS, stripped, or principal or interest strip)?
  2. marked "noncovered", and bought from another investor, not when it was first sold? When the statement has no such mark, ask whether they bought it that way before 2014 (before 2016 for an inflation-protected bond or a contingent payment note).
  3. a contingent payment or market-linked note that paid more or less in 2025 than its projected amount?

  None: record \`true\`. Any: record \`false\`. A boolean, category \`investment_income\`.
- **The right OID**: after \`false\`, \`pendingFacts\` lists \`<bond>.taxable_oid\` for each taxable bond, category \`investment_income\`. For a bond that is none of the three, record \`"as_printed"\`: the return takes its box 6 off. For the others, ask for the 2025 OID that their broker or tax preparer figured under IRS Publication 1212, and record \`{ "oid": <that figure>, "printedOid": <the box 1 or box 8 of the form> }\`. For a STRIPS, a statement that says its OID is based on the price they paid gives that figure. Never work it out yourself. If they do not have it, leave the key unanswered, tell them who can give it, and say that the return is not ready without it. When a corrected form prints another OID, \`pendingFacts\` lists the key again: ask for the new figure, and never record the old one again.
- **Tax-exempt OID** (box 11): the form does not say which state the bond is from, or whether it is a private activity bond. When \`pendingFacts\` lists \`ca_540.schedule_ca.addition.2b\`, ask how much of all their tax-exempt interest and OID, after premium, is from bonds that California taxes: another state's or its cities', the District of Columbia's or American Samoa's, not California's, Puerto Rico's, Guam's or the U.S. Virgin Islands'. When it lists \`amt.private_activity_bond_oid\`, ask how much of box 11, less box 6, is from private activity bonds ("AMT bonds" on some statements). Each is a number, 0 when none, under category \`state_local_tax\` and \`other\`.
- **Not handled**: a tax-exempt bond that was stripped. Part of its OID can be taxable: say that a CPA must figure it.
- Tell the user once to keep each 1099-OID: the OID they report adds to what the bond cost them, and lowers the gain when they sell it.`,
});
