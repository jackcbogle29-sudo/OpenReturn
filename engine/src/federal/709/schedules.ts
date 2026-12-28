import { limits, type GiftInput } from "../../giftTax/input.js";
import { key } from "../../giftTax/shares.js";
import { roundDollars, roundToPlaces, sum } from "../../money.js";
import type { Answer, DonorDetails, Listed } from "./details.js";
import type { Form709 } from "./types.js";

/*
 * 2026 instructions, Part I lines 18–21 and Part III line 1.
 * Unmarried donors skip line 19. Married donors decline splitting.
 */
export function general(donor: DonorDetails, married: boolean, count: number): Partial<Form709> {
  const prior = donor.previous.length > 0;
  return {
    "0.donor.first": donor.first,
    "0.donor.last": donor.last,
    "0.donor.ssn": donor.ssn,
    "0.donor.street": donor.street,
    "0.donor.unit": donor.unit ?? "",
    "0.donor.city": donor.city,
    "0.donor.state": donor.state,
    "0.donor.zip": donor.zip,
    "0.donor.domicile": donor.domicile,
    "0.donor.citizenship": donor.citizenship,
    "0.extended": donor.extended,
    "0.donor.count": count,
    "0.prior.yes": prior,
    "0.prior.no": !prior,
    "0.changed.yes": prior && donor.addressChanged === true,
    "0.changed.no": prior && !donor.addressChanged,
    "0.married.yes": married,
    "0.dsue.no": true,
    "0.digital.no": true,
    "1.consent.split.no": married,
    "2.a.discount.no": true,
  };
}

const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
function description(row: Listed, input: GiftInput) {
  const ownership = input.gifts[row.source]!.owner;
  const half = ownership === "community" || ownership === "joint" ? " (1/2 " + ownership + ")" : "";
  if (row.kind === "Trump account") return "Trump account, future interest" + half;
  if (row.kind === "529") return "529 contribution" + half;
  return (row.kind === "check" ? "Check" : "Cash") + half;
}

/*
 * Keep the filing decision on the exact shares. Print indivisible cents
 * in rotation for repeated transfers to the same people. With two owners
 * and two recipients the order is giver A, partner B, giver B, partner A.
 */
function printedRows(answer: Answer, input: GiftInput) {
  if (answer.rows.every((row) => roundToPlaces(row.amount, 2) === row.amount)) return answer.rows;
  const next = new Map<string, number>();
  const remaining = new Map<string, number>();
  const printed: Listed[] = [];
  for (const source of new Set(answer.rows.map((row) => row.source))) {
    const gift = input.gifts[source]!;
    const rows = answer.rows.filter((row) => row.source === source);
    const labels = gift.to.map(key);
    const sorted = [...labels].sort();
    const group = JSON.stringify([gift.owner, gift.kind, ...sorted]);
    const shared = gift.owner === "community" || gift.owner === "joint";
    const count = labels.length * (shared ? 2 : 1);
    const cents = roundDollars(rows[0]!.amount * count * 100);
    const extra = cents % count;
    const start = next.get(group) ?? 0;
    next.set(group, (start + extra) % count);
    for (const [index, row] of rows.entries()) {
      const id = key(row.to);
      // With both rows listed their original order survives a later change of spouse label.
      const recipient = sorted.indexOf(rows.length === labels.length ? labels[index]! : id);
      const slot = !shared
        ? recipient
        : answer.owner === "giver"
          ? 2 * recipient
          : count - 1 - 2 * recipient;
      const oddCent = (slot + count - start) % count < extra ? 1 : 0;
      const amount = ((cents - extra) / count + oddCent) / 100;
      const available = remaining.get(id) ?? limits[input.year].annual;
      const exclusion = row.kind === "Trump account" ? 0 : Math.min(amount, available);
      remaining.set(id, roundToPlaces(available - exclusion, 2));
      printed.push({ ...row, amount, exclusion });
    }
  }
  return printed;
}

/*
 * DECISION (2026-12-28, by the author, 709-1): Rev. Proc. 2026-25 §6
 * requires reporting as future interests but gives no row. Use Schedule A
 * Part 1, "Gifts Subject Only to Gift Tax", for non-skip Trump accounts.
 * Instructions, Schedule A Part 1: group charities before other gifts.
 */
export function scheduleA(
  paper: Partial<Form709>,
  answer: Answer,
  input: GiftInput,
  donor: DonorDetails,
) {
  const printed = printedRows(answer, input);
  const charity = printed.filter((row) => row.kind === "charity");
  const rows = [...charity, ...printed.filter((row) => row.kind !== "charity")];
  for (const [index, row] of rows.entries()) {
    const item = items[index]!;
    const person = donor.donees.find((donee) => key(donee.label) === key(row.to))!;
    const [year, month, day] = row.date.split("-");
    paper[`2.a1.${item}.item`] = item;
    paper[`2.a1.${item}.donee`] = person.name + ", " + person.address;
    paper[`2.a1.${item}.relationship`] = person.relationship;
    paper[`2.a1.${item}.description`] = description(row, input);
    paper[`2.a1.${item}.basis`] = row.amount;
    paper[`2.a1.${item}.date`] = month + "/" + day + "/" + year;
    paper[`2.a1.${item}.value`] = row.amount;
    paper[`2.a1.${item}.net`] = row.amount;
    paper[`2.a1.${item}.charity`] = row.kind === "charity";
  }
  const gross = roundToPlaces(sum(...rows.map((row) => row.amount)), 4);
  const excluded = roundToPlaces(sum(...rows.map((row) => row.exclusion)), 4);
  const included = roundToPlaces(gross - excluded, 4);
  // Part 4 line 7 deducts only the portion not already excluded on line 2.
  const deduction = roundToPlaces(sum(...charity.map((row) => row.amount - row.exclusion)), 4);
  const taxable = roundToPlaces(included - deduction, 4);
  paper["2.a1.total"] = gross;
  paper["5.a4.1"] = gross;
  paper["5.a4.2"] = excluded;
  paper["5.a4.3"] = included;
  paper["5.a4.4"] = 0;
  paper["5.a4.5"] = 0;
  paper["5.a4.6"] = 0;
  paper["5.a4.7"] = deduction;
  paper["5.a4.8"] = deduction;
  paper["5.a4.9"] = taxable;
  paper["5.a4.10"] = 0;
  paper["5.a4.11"] = taxable;
}
