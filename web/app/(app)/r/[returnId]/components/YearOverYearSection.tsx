"use client";

import { formatWholeDollars } from "@/lib/format";
import { comparisonSections, comparisonStatus, type YearOverYear } from "@/lib/yearOverYear";

export function YearOverYearSection({
  comparison,
  cadeBusy,
  onAnswer,
}: {
  comparison: YearOverYear;
  cadeBusy: boolean;
  onAnswer: () => void;
}) {
  const { compared, questions, lines, settled } = comparison;
  const sections = comparisonSections(comparison);

  return (
    <div className="surface space-y-3 px-4 py-3 text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-ink-primary">Compared with 2024</span>
        {compared !== "nothing" && (
          <span className="text-ink-muted">{comparisonStatus(comparison)}</span>
        )}
      </div>

      {sections.map(([title, items]) => (
        <div key={title} className="grid gap-x-3 gap-y-1 sm:grid-cols-[6rem_1fr]">
          <div className={title === "To answer" ? "font-medium text-warn" : "text-ink-muted"}>
            {title}
          </div>
          <ul className="space-y-1.5 leading-relaxed text-ink-secondary">
            {items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      ))}

      {questions.length > 0 && (
        <button
          type="button"
          onClick={onAnswer}
          disabled={cadeBusy}
          className="rounded-lg border border-border-strong px-3 py-1.5 font-medium text-ink-primary transition-colors hover:bg-bg-elevated disabled:opacity-50"
        >
          Answer with Cade
        </button>
      )}

      {lines.length > 0 && (
        <details>
          <summary className="cursor-pointer font-medium text-accent">
            Both years, line by line
          </summary>
          <table className="mt-2 w-full text-ink-secondary tabular-nums">
            <thead className="text-ink-muted">
              <tr>
                <th className="py-1 text-left font-normal">Line</th>
                <th className="py-1 text-right font-normal">2024</th>
                <th className="py-1 text-right font-normal">{settled ? "2025" : "2025 so far"}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(({ title, prior, current }) => (
                <tr key={title}>
                  <td className="py-0.5 pr-2">{title}</td>
                  <td className="py-0.5 text-right">{formatWholeDollars(prior)}</td>
                  <td className="py-0.5 text-right">{formatWholeDollars(current)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
