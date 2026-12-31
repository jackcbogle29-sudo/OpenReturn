import { CA_SCHEME } from "./caDesignators";
import type { OutlineScheme } from "./ecfrDesignators";
import type { Entry } from "./ecfrEntries";

/*
 * The usual (a), (1), (A), (i) levels, with insertions at the same level:
 * in § 2.404, (a-1) follows (a)(4), then (b) follows (a-1)(3). A dash
 * inside one number cannot also be the id separator between (a) and (1).
 */
export const TEXAS_SCHEME: OutlineScheme = {
  ...CA_SCHEME,
  kindsOf: ({ token, italic }) => CA_SCHEME.kindsOf({ token: token.split("-")[0], italic }),
  follows(kind, last, token) {
    const [base, inserted = "0"] = last.split("-");
    if (token.includes("-")) return token === base + "-" + (Number(inserted) + 1);
    return CA_SCHEME.follows(kind, base, token);
  },
  idSegment: (token) => token.replace("-", "_"),
};

// The Council prints one number at the start of each numbered paragraph.
export function texasEntry(text: string): Entry {
  const mark = /^\(([a-zA-Z0-9]+(?:-\d+)?)\)(?: |$)/.exec(text);
  if (!mark) return { kind: "text", text, example: false };
  return {
    kind: "paragraph",
    pieces: [
      {
        designator: { token: mark[1], italic: false },
        numText: mark[0].trim(),
        heading: "",
        body: text.slice(mark[0].length),
        text,
      },
    ],
  };
}
