/*
 * A Texas number needs its book. The Family Code and the Constitution
 * share a law file. Keys include the book ("fam-3.102", "const-16.15"),
 * while the reader shows the printed number ("3.102", "15").
 * A bare 3.102 stays a federal regulation.
 */

const FAMILY =
  /^(?:TX|Tex\. Fam\. Code|Texas Family Code)\s+(?:(?:section|sec\.|§)\s*)?(\d+\.\d+)(.*)$/i;
const ARTICLE =
  /^(?:Tex\. Const\.|Texas Constitution)\s+(?:art\.|article)\s+(?:XVI|16),?\s+(?:section|sec\.|§)\s*(\d+)(.*)$/i;

export function splitTexasCitation(raw: string): { section: string; rest: string } | null {
  const family = raw.match(FAMILY);
  if (family) return { section: "fam-" + family[1], rest: family[2] };
  const article = raw.match(ARTICLE);
  return article ? { section: "const-16." + article[1], rest: article[2] } : null;
}

export function texasSectionLabel(section: string) {
  const family = section.startsWith("fam-");
  const number = section.slice(family ? "fam-".length : "const-16.".length);
  const prefix = family ? "Tex. Fam. Code § " : "Tex. Const. art. XVI, § ";
  return { number, citation: prefix + number };
}

export function texasCitationOf(section: string, path: string[]): string {
  return texasSectionLabel(section).citation + path.map((part) => "(" + part + ")").join("");
}
