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
function keysInCode(): string[] {
  const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((file) =>
    file.endsWith(".ts"),
  );
  return files.flatMap((file) =>
    [...readFileSync(join(SRC, file), "utf8").matchAll(KEYS)].map(([, key = ""]) =>
      key.replace(/\$\{[^}]*\}/g, ANY).replace(/\.$/, `.${ANY}`),
    ),
  );
}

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
  (known ??= matcher([...factKeys(), ...keysInCode()])).test(key);
