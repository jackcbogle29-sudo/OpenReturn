import type { ExpectedSource, YearOverYear } from "@openreturn/engine";
import { formatMoney } from "./format";

const FAMILY_LABELS: Record<ExpectedSource["family"], string> = {
  wages: "wages",
  investment: "interest or dividends",
  k1: "K-1",
  retirement: "retirement payments",
  childcare: "child care",
  rental: "rental property",
  business: "business",
};

/* "First Prairie Bank · $1,840 · interest or dividends" */
function sourceLabel({ family, name, amount }: ExpectedSource): string {
  const who = name ?? "Payer not named on last year's return";
  const paid = amount === null ? [] : [formatMoney(amount)];
  return [who, ...paid, FAMILY_LABELS[family]].join(" · ");
}

/* The parts that have something to show, in reading order. */
export function comparisonParts(comparison: YearOverYear): Array<[string, string[]]> {
  const { whyNot, checklist, questions, answered, notes } = comparison;
  const waiting = checklist.filter(({ status }) => status === "waiting");
  /* Past the six that are asked, and the day that divides a couple's income: nothing explains them. */
  const isForCpa = ({ id }: { id: string }) =>
    id.startsWith("note.not_asked.") || id === "note.community_property";
  const parts: Array<[string, string[]]> = [
    ["Not compared", whyNot === null ? [] : [whyNot]],
    ["Not in yet", waiting.map(sourceLabel)],
    ["Cade will ask", questions.map(({ ask }) => ask)],
    ["Answered", answered.flatMap(({ note }) => note ?? [])],
    ["Explained", notes.filter((note) => !isForCpa(note)).map(({ text }) => text)],
    ["For the CPA", notes.filter(isForCpa).map(({ text }) => text)],
  ];
  return parts.filter(([, items]) => items.length > 0);
}

/** Last year's return beside this one: what is missing, what Cade asks, and both years' lines. */
export function YearOverYearSection({
  comparison,
  taxYear,
}: {
  comparison: YearOverYear;
  taxYear: number;
}) {
  const { lines, settled } = comparison;
  const parts = comparisonParts(comparison);
  const nothingToAsk = settled ? "Nothing to ask." : "Nothing to ask yet.";

  return (
    <div>
      <h4
        className="mb-2.5 text-[12px] font-semibold tracking-wider uppercase"
        style={{ color: "var(--text-tertiary)" }}
      >
        Compared With {taxYear - 1}
      </h4>
      <div className="divide-y rounded-xl border text-[14px]">
        {parts.length === 0 && (
          <div className="p-4" style={{ color: "var(--text-tertiary)" }}>
            {nothingToAsk}
          </div>
        )}
        {parts.map(([title, items]) => (
          <div key={title} className="grid grid-cols-[8rem_1fr] gap-4 px-4 py-3">
            <div style={{ color: "var(--text-tertiary)" }}>{title}</div>
            <ul className="space-y-1.5">
              {items.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
        {lines.length > 0 && (
          <details className="px-4 py-3">
            <summary className="cursor-pointer font-medium">Both years, line by line</summary>
            <table className="mt-2 w-full tabular-nums">
              <thead style={{ color: "var(--text-tertiary)" }}>
                <tr>
                  <th className="py-1 text-left font-normal">Line</th>
                  <th className="py-1 text-right font-normal">{taxYear - 1}</th>
                  <th className="py-1 text-right font-normal">
                    {settled ? taxYear : `${taxYear} so far`}
                  </th>
                </tr>
              </thead>
              <tbody>
                {lines.map(({ title, prior, current }) => (
                  <tr key={title}>
                    <td className="py-0.5 pr-2">{title}</td>
                    <td className="py-0.5 text-right">{formatMoney(prior)}</td>
                    <td className="py-0.5 text-right">{formatMoney(current)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>
    </div>
  );
}
