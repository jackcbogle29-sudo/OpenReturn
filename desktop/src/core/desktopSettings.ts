/* The settings of the app, one row for each. */
import type { LawLibrary } from "../../../canon/src/db/libraryNames";
import type { DbAdapter, ProviderId } from "../kernel/types";
import { LAWS, type LawChoices } from "./lawLibraries";

/** Older builds read and write exactly these two rows. New laws keep their library names. */
const OLD_NAMES: Partial<Record<LawLibrary, string>> = {
  "law:federal": "lawFederalOn",
  "law:CA": "lawCaOn",
};

function lawChoices(saved: ReadonlyMap<string, string>): LawChoices {
  return Object.fromEntries(
    LAWS.map(({ library, publisher }) => {
      const choice = saved.get(OLD_NAMES[library] ?? library);
      return [library, choice === undefined ? !!publisher : choice === "true"];
    }),
  ) as LawChoices;
}

export type ReasoningEffort = "" | "low" | "medium" | "high";

export interface DesktopSettings {
  provider: ProviderId;
  model: string;
  judgeProvider: ProviderId;
  judgeModel: string;
  /** An Ollama server, on this computer or on the network. Ends in /v1. */
  ollamaUrl: string;
  /** Any other server that speaks the OpenAI chat completions API. Ends in /v1. */
  customUrl: string;
  /** Sent as `reasoning_effort` to Ollama and custom servers; "" sends nothing. */
  reasoningEffort: ReasoningEffort;
  lawOn: LawChoices;
  theme: "light" | "dark" | "system";
  /** The startup key screen was completed. */
  setupDone: boolean;
}

export const DEFAULT_DESKTOP_SETTINGS: DesktopSettings = {
  provider: "google",
  model: "gemini-helium",
  judgeProvider: "google",
  judgeModel: "gemini-helium",
  ollamaUrl: "http://127.0.0.1:11434/v1",
  customUrl: "",
  reasoningEffort: "",
  lawOn: lawChoices(new Map()),
  theme: "system",
  setupDone: false,
};

export async function loadSettings(db: DbAdapter): Promise<DesktopSettings> {
  const rows = await db.query(`SELECT key, value FROM desktop_settings`);
  const saved = new Map(rows.map((row) => [String(row.key), String(row.value)]));
  const text = <K extends keyof DesktopSettings>(key: K): DesktopSettings[K] =>
    (saved.get(key) as DesktopSettings[K] | undefined) ?? DEFAULT_DESKTOP_SETTINGS[key];
  return {
    provider: text("provider"),
    model: text("model"),
    judgeProvider: text("judgeProvider"),
    judgeModel: text("judgeModel"),
    ollamaUrl: text("ollamaUrl"),
    customUrl: text("customUrl"),
    reasoningEffort: text("reasoningEffort"),
    lawOn: lawChoices(saved),
    theme: text("theme"),
    setupDone: saved.get("setupDone") === "true",
  };
}

export async function saveSettings(db: DbAdapter, settings: DesktopSettings): Promise<void> {
  const { lawOn, ...others } = settings;
  const laws = LAWS.map(({ library }) => [OLD_NAMES[library] ?? library, lawOn[library]] as const);
  for (const [key, value] of [...Object.entries(others), ...laws]) {
    await db.execute(
      `INSERT INTO desktop_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, String(value)],
    );
  }
}
