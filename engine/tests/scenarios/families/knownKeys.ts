/* The fact and decision keys that the engine knows, so a misspelled one is found. */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as factKinds from "../../../src/facts/index.js";

const SRC = join(__dirname, "../../../src");
const ANY = "\u0000";

/* Every key of a fact is a constant of a fact kind, or made by its make...Key(). */
function factKeys(): string[] {
  const stringsIn = (item: unknown): string[] =>
    typeof item === "string"
      ? [item]
      : typeof item === "object" && item !== null
        ? Object.values(item).flatMap(stringsIn)
        : [];
  return Object.entries(factKinds).flatMap(([name, item]) =>
    typeof item !== "function"
      ? stringsIn(item)
      : /^make.*Key$/.test(name)
        ? [String((item as (...parts: string[]) => unknown)(ANY, ANY, ANY, ANY))]
        : [],
  );
}

/* A key also stands in the code that reads it: "use_tax.owed_amount", `decisions.x.${id}`. */
const KEYS = /["`]([a-z][a-z0-9_]*(?:\.(?:[A-Za-z0-9_-]|\$\{[^}]*\})+)+\.?)["`]/g;
/* A part of a key that has a name in the file: const LTC_KEY_MIDDLE = "ltc_benefits". */
const NAMED_PART = /const ([A-Z0-9_]+) = "([^"]*)"/g;
function keysOf(code: string): string[] {
  const parts = new Map([...code.matchAll(NAMED_PART)].map(([, name = "", text]) => [name, text]));
  const spelled = code.replace(/\$\{([A-Z0-9_]+)\}/g, (all, name) => parts.get(name) ?? all);
  return [...spelled.matchAll(KEYS)].map(([, key = ""]) =>
    key.replace(/\$\{[^}]*\}/g, ANY).replace(/\.$/, `.${ANY}`),
  );
}

/* The engine's code, by its path from src. */
const codeFiles = (folder: string): Array<[file: string, code: string]> =>
  (readdirSync(join(SRC, folder), { recursive: true }) as string[])
    .filter((file) => file.endsWith(".ts"))
    .map((file) => [file, readFileSync(join(SRC, folder, file), "utf8")]);
const readCode = (folder: string): string[] => codeFiles(folder).map(([, code]) => code);

const matcher = (keys: string[]): RegExp =>
  new RegExp(
    `^(${[...new Set(keys)]
      .map((key) =>
        key
          .split(ANY)
          .map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join(".+"),
      )
      .join("|")})$`,
  );

let known: RegExp | undefined;

/** Whether a fact or a decision has the key: "use_tax.owed_amount", "decisions.scope.use_tax_zero_reason". */
export const isKnownKey = (key: string): boolean =>
  (known ??= matcher([...factKeys(), ...readCode("").flatMap(keysOf)])).test(key);

const COMMENTS = /\/\*[\s\S]*?\*\//g;

/** The file of src/facts/kinds that says what a fact holds: "earnedIncomeCredit.ts". */
export const fileOfFact = (key: string): string | undefined =>
  codeFiles("facts/kinds").find(([, code]) =>
    matcher(["no key", ...keysOf(code.replace(COMMENTS, ""))]).test(key),
  )?.[0];

const CATEGORY = /(?:_CATEGORY = |category === )"([a-z0-9_]+)"/g;
let categories: Array<[keys: RegExp, category: string]> | undefined;

/** The category of a key with a name in it, such as "business.studio": a list of them is read by category. */
export function categoryOf(key: string): string | undefined {
  categories ??= readCode("facts/kinds").flatMap((code): Array<[RegExp, string]> => {
    const named = new Set([...code.matchAll(CATEGORY)].map(([, category = ""]) => category));
    const keys = keysOf(code).filter((each) => each.includes(ANY));
    const [only] = named;
    return named.size === 1 && only && keys.length > 0 ? [[matcher(keys), only]] : [];
  });
  return categories.find(([keys]) => keys.test(key))?.[1];
}
