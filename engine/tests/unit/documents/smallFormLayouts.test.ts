/*
 * The small forms and the Schedules K-1 (tests/scenarios/documents): what a
 * layout prints is what its value object and its parties hold, no more and no
 * less, and every value is where the recorder says.
 */

import { describe, expect, it } from "vitest";
import { PAGE_H, PAGE_W, type DrawnValue } from "../../scenarios/documents/draw.js";
import { NOT_PRINTED } from "../../scenarios/documents/irsGrid.js";
import { CASES, FULL_K1, PARTIES } from "./smallFormCases.js";

/* The names the recorder gives to values that every form has. */
const PARTY_KEYS: Array<[RegExp, string]> = [
  [/^(payerName|lenderName|filerName|entityName)$/, "issuer.name"],
  [/^(payerTin|lenderTin|filerTin|filerEin|entityEin)$/, "issuer.tin"],
  [/^filerAddress\.line1$/, "issuer.street"],
  [/^studentName$/, "recipient.name"],
  [/^(studentTin|recipient\.ssn)$/, "recipient.tin"],
  [/^address\.street$/, "recipient.street"],
];

/* The kind of form, the number of a box, and the school's city, which prints in one line with its state. */
const NO_VALUE = /^form$|^boxes\.\d+\.box$|^filerAddress\.(city|state|zip)$/;

const partyKey = (path: string) => PARTY_KEYS.find(([pattern]) => pattern.test(path))?.[1] ?? path;

/* Every value of the object, by its path. A false check box prints nothing. */
function leaves(value: unknown, path = ""): Array<[string, string | number | boolean]> {
  if (value === undefined || value === false) return [];
  if (typeof value !== "object" || value === null) {
    return [[path, value as string | number | boolean]];
  }
  return Object.entries(value)
    .filter(([key]) => !NOT_PRINTED.includes(key))
    .flatMap(([key, entry]) => leaves(entry, path ? `${path}.${key}` : key));
}

function expectedValues(value: object): Map<string, string | number | boolean> {
  const { issuer, recipient, accountNumber } = PARTIES;
  const known = new Map<string, string | number | boolean>(
    leaves({ issuer, recipient, accountNumber }),
  );
  for (const [path, entry] of leaves(value)) {
    if (!NO_VALUE.test(path)) known.set(partyKey(path), entry);
  }
  if ("filerAddress" in value) known.set("issuer.cityStateZip", "Alder, CA 92363");
  return known;
}

/* A printed amount: "$ (1,204.50)" and "12.5 %" are numbers, "NONE" is zero. */
function printedNumber(text: string): number {
  const amount = Number(text.replace(/[$%(),\s]/g, "").replace("NONE", "0"));
  return text.includes("(") ? -amount : amount;
}

/* Withdrawals are positive in the fact; the form prints them in parentheses. */
const WITHDRAWALS = "capitalAccount.withdrawalsAndDistributions";

/* A closing date is MM/DD/YYYY on the form. */
const asPrinted = (value: string) => value.replace(/^(\d{4})-(\d\d)-(\d\d)$/, "$2/$3/$1");

function agrees(field: string, text: string, value: string | number | boolean): boolean {
  if (value === true) return text === "X" || text.toUpperCase() === "YES";
  if (typeof value === "number") {
    return printedNumber(text) === (field === WITHDRAWALS ? -value : value);
  }
  if (text === "X") return ["partnerType", "filerType", "transactionType", "box5"].includes(field);
  const whole = asPrinted(String(value)).toUpperCase();
  /* A long description wraps: each of its lines is a part of the value. */
  if (field === "box3" && whole.length > 40) return whole.includes(text.toUpperCase());
  /* The claim number on an SSA-1099 is the beneficiary's number and a letter. */
  return text.toUpperCase() === whole || (field === "recipient.tin" && text === `${whole}A`);
}

const overlap = (first: DrawnValue, second: DrawnValue): boolean => {
  if (first.page !== second.page) return false;
  const [x1, y1, w1, h1] = first.box;
  const [x2, y2, w2, h2] = second.box;
  return x1 < x2 + w2 && x2 < x1 + w1 && y1 < y2 + h2 && y2 < y1 + h1;
};

describe.each(CASES)("$name", ({ draw, value, notOnForm }) => {
  it("prints every value of the object, and no other", async () => {
    const { drawn } = await draw();
    const known = expectedValues(value);
    const wrong = drawn.filter(({ field, text }) => {
      const entry = known.get(field);
      return entry === undefined || !agrees(field, text, entry);
    });
    expect(wrong).toEqual([]);
    const fields = new Set(drawn.map(({ field }) => field));
    const missing = [...known.keys()].filter((field) => !fields.has(field));
    expect(missing.sort()).toEqual([...notOnForm].sort());
  });

  it("gives the same bytes twice", async () => {
    const [first, second] = [await draw(), await draw()];
    expect(Buffer.from(first.pdf).equals(Buffer.from(second.pdf))).toBe(true);
  });

  it("keeps each value on the page and apart from the others", async () => {
    const { drawn } = await draw();
    const outside = drawn.filter(({ box: [xPos, yPos, width, height] }) => {
      return xPos < 0 || yPos < 0 || xPos + width > PAGE_W || yPos + height > PAGE_H;
    });
    expect(outside).toEqual([]);
    const pairs = drawn.flatMap((entry, index) =>
      drawn.slice(index + 1).filter((other) => overlap(entry, other)),
    );
    expect(pairs).toEqual([]);
  });
});

describe("a value the form has no box for", () => {
  it("throws, so that it is not lost", async () => {
    const misc = CASES.find((entry) => entry.name === "1099-MISC");
    await expect(misc?.draw({ box14: 5000 })).rejects.toThrow("no place for box14");
  });
});

describe("the software Schedule K-1", () => {
  it("prints an amount on the statement when the face says STMT", async () => {
    const full = CASES.find((entry) => entry.value === FULL_K1);
    const drawn = (await full?.draw())?.drawn ?? [];
    const pagesOf = (code: string) => {
      const at = FULL_K1.boxes.findIndex((entry) => entry.box === "13" && entry.code === code);
      return drawn
        .filter((entry) => entry.field === `boxes.${at}.amount`)
        .map((entry) => entry.page);
    };
    expect(pagesOf("A")).toEqual([1, 2, 2]);
    expect(pagesOf("ZZ")).toEqual([2]);
  });
});
