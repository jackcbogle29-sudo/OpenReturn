export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatValuePreview(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number") return value.toLocaleString("en-US");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const text = JSON.stringify(value);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

export function verdictMeta(verdict: string | null): {
  label: string;
  bg: string;
  fg: string;
} {
  switch (verdict) {
    case "accurate":
      return { label: "Accurate", bg: "var(--positive-bg)", fg: "var(--positive-fg)" };
    case "inaccurate":
      return { label: "Inaccurate", bg: "var(--danger-bg)", fg: "var(--danger-fg)" };
    case "needs_more_facts":
      return { label: "Needs Facts", bg: "var(--warning-bg)", fg: "var(--warning-fg)" };
    case "review_failed":
      return { label: "Review Failed", bg: "var(--warning-bg)", fg: "var(--warning-fg)" };
    case "pending":
      return { label: "In Review", bg: "var(--bg-subtle)", fg: "var(--text-tertiary)" };
    default:
      return { label: "Not Reviewed", bg: "var(--bg-subtle)", fg: "var(--text-secondary)" };
  }
}

const UNREACHABLE_PREFIX = "error sending request for url (";
/* The kernel's words for an answer that broke off, and for a refusal (src-tauri/src/llm_proxy.rs). */
const BROKE_OFF = /^(error decoding response body|request or response body error)/;
const NO_READING = "The model did not return a reading.";
const STOPPED = "The provider stopped the answer: ";
const REFUSED = /^Provider returned HTTP (\d{3}): (.*)$/s;
/* askStructured names the judge or reader. Older saved calls just said "Judge failed". */
const STRUCTURED =
  /^(?:Ask — [\w ]+|prior-year-[\w-]+|Judge failed|Anthropic judge failed) \((\d{3})\): (.*)$/s;

/* Ask and Analyze store the parser's diagnostic. WebKit and Chromium can quote the answer. */
function unreadableAnswer(message: string): boolean {
  const detail = message.replace(/^(?:SyntaxError|ZodError):\s*/, "");
  if (/^(JSON Parse error:|JSON\.parse:|Unexpected end of JSON input$)/.test(detail)) return true;
  if (/^(Unexpected token |").* is not valid JSON$/s.test(detail)) return true;
  if (
    /^(Unexpected|Expected|Bad|Unterminated|Exponent|No number) .* JSON at position \d+/s.test(
      detail,
    )
  )
    return true;
  /* Zod reports a list of issues, each with a code, a path and a message. */
  return (
    /^\[\s*\{/.test(detail) &&
    /"code"\s*:\s*"/.test(detail) &&
    /"path"\s*:\s*\[/.test(detail) &&
    /"message"\s*:\s*"/.test(detail)
  );
}

/*
 * What to do about a refusal, by its status, its error code or the first words of the server's
 * sentence. Only the first words: the sentence may quote the conversation. The first match counts.
 */
const REFUSALS: [RegExp, string][] = [
  [
    /^402|"insufficient_quota"|: ?"Your credit balance is too low/,
    "Your account with the model provider has no credit left. Add credit on the provider's website, then try again.",
  ],
  [
    /^413|"context_length_exceeded"|: ?"(Request too large|prompt is too long|This model's maximum context length)/,
    "The conversation or the document is too large for this model, or for your account with its provider. Pick another model in Settings.",
  ],
  [/^401/, "The model server did not accept the API key. Check the key in Settings."],
  [
    /^404/,
    "The model server does not know this model, or its address is wrong. Check both in Settings.",
  ],
];

/* A clipped body can still identify a known problem. Never quote it in the notice. */
function refusalText(status: number, body: string): string {
  const refusal = `${status}: ${body}`;
  const known = REFUSALS.find(([pattern]) => pattern.test(refusal));
  if (known) return known[1];
  if (status === 429) return "You reached the model provider's limit for now. Try again later.";
  if (status >= 500)
    return `The model server has a problem of its own (HTTP ${status}). Try again in a few minutes.`;
  return `The model server refused the request (HTTP ${status}).`;
}

/** Turns a failed model request into words a person can act on. */
export function modelErrorText(err: unknown): string {
  const original = err instanceof Error ? err.message : String(err);
  /* Ask adds this prefix to every failed turn. Keep it on errors from the app itself. */
  const message = original.replace(/^The answer failed: /, "");
  const refusal = REFUSED.exec(message) ?? STRUCTURED.exec(message);
  if (refusal) return refusalText(Number(refusal[1]), refusal[2]);
  if (unreadableAnswer(message))
    return "We couldn't read the model's answer, so try again or pick another model.";
  /* Older scans saved the model's own words with the failed reading. */
  if (message.startsWith(NO_READING) && message.includes(" It said: ")) return NO_READING;
  /* Keep the known overload notice. Other stream errors can quote the request. */
  if (message === `${STOPPED}Overloaded`) return message;
  if (BROKE_OFF.test(message) || message.startsWith(STOPPED))
    return "The connection to the model server broke before the answer was complete. Try again.";
  if (!message.startsWith(UNREACHABLE_PREFIX)) return original;

  let location = "";
  try {
    const url = new URL(message.slice(UNREACHABLE_PREFIX.length, -1));
    if (url.protocol === "http:" || url.protocol === "https:") location = ` at ${url.origin}`;
  } catch {
    /* An unreadable address is not safe to display. */
  }
  return `The model server${location} did not answer. Check that it is on and on this network, or pick another model in Settings.`;
}
