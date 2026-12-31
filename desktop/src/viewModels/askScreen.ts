/* Ask the Tax Code: the earlier questions, the open one, and the one Canon works on now. */
import type { AskTurn } from "../core/askTurn";
import type { AskThreadRecord } from "../core/filingStore";
import { LAWS, type Law } from "../core/lawLibraries";
import type { AppModel } from "../core/state/appModel";
import type { RunningQuestion } from "../core/state/questions";
import { derived, following, StateCell, type Readable } from "../core/state/readable";
import type { Jurisdiction } from "../kernel/types";
import { chartsOf, type ChartOf } from "./charts";
import type { ViewModel } from "./viewModel";

export interface AskScreenState {
  threads: AskThreadRecord[];
  /** A question is open; else the screen shows its start. */
  isOpen: boolean;
  /** The answered questions of the open thread. */
  turns: AskTurn[];
  /** The question that Canon works on, when it belongs to the open thread. */
  running: RunningQuestion | null;
  problem: string | null;
  /** Canon works on a question, in this thread or in another one. */
  busy: boolean;
  canonReady: boolean;
  draft: string;
  switches: { id: Jurisdiction; label: string; on: boolean }[];
  scopeProblem: string | null;
  jurisdictions: Jurisdiction[];
  chartOf: ChartOf;
}

export interface AskScreenActions {
  open(threadId: string): void;
  startNew(): void;
  write(question: string): void;
  searchIn(id: Jurisdiction, on: boolean): void;
  ask(): void;
}

interface Choices {
  draft: string;
  off: Jurisdiction[];
}

const FIRST_CHOICES: Choices = { draft: "", off: [] };

/*
 * With every switch off, search all the jurisdictions shown. Canon needs instruction
 * passages before a judge can ask for a statute, so a law-only question must wait.
 */
function scopeOf(included: Law[], off: Jurisdiction[]) {
  const shown = LAWS.filter((law) => law.publisher || included.includes(law));
  const switches = shown.map(({ id, name, publisher }) => ({
    id,
    label: publisher ? `${name} (${publisher})` : `${name} law`,
    on: !off.includes(id),
  }));
  const on = shown.filter(({ id }) => !off.includes(id));
  const selected = on.length ? on : shown;
  const instructions = shown
    .filter((law) => law.publisher)
    .map((law) => law.name)
    .join(" or ");
  const scopeProblem = selected.some((law) => law.publisher)
    ? null
    : `${selected.map((law) => law.name).join(" and ")} ${selected.length === 1 ? "has" : "have"} law here but no instructions. Keep ${instructions} on too.`;
  return { switches, scopeProblem, jurisdictions: selected.map(({ id }) => id) };
}

function askState(
  model: AppModel,
  openThread: Readable<string | null>,
  choices: Readable<Choices>,
): Readable<AskScreenState> {
  const { questions, connection } = model;
  const chartOf = chartsOf(model);
  const openTurns = following(openThread, (threadId) => questions.of(threadId));
  return derived(
    [
      questions.threads,
      openThread,
      openTurns,
      questions.running,
      questions.problems,
      connection,
      choices,
      model.appSettings.laws,
    ],
    (threads, threadId, turns, asked, problems, { canonReady }, chosen, laws): AskScreenState => ({
      draft: chosen.draft,
      ...scopeOf(laws, chosen.off),
      threads,
      isOpen: threadId !== null,
      turns: turns.filter((turn) => turn.id !== asked?.turnId),
      running: asked?.threadId === threadId ? asked : null,
      problem: (threadId && problems[threadId]) || null,
      busy: asked !== null,
      canonReady,
      chartOf,
    }),
  );
}

/** `openThread` is kept by the app: the question is still open after a look at the law. */
export function askScreen(
  model: AppModel,
  openThread: StateCell<string | null>,
): ViewModel<AskScreenState, AskScreenActions> {
  const { questions, connection } = model;
  const choices = new StateCell(FIRST_CHOICES);
  const state = askState(model, openThread, choices);
  const choose = (change: Partial<Choices>) => choices.update((now) => ({ ...now, ...change }));

  return {
    state,
    actions: {
      open: openThread.set,
      startNew: () => openThread.set(null),
      write: (draft) => choose({ draft }),
      searchIn(id, on) {
        const off = choices.get().off.filter((value) => value !== id);
        choose({ off: on ? off : [...off, id] });
      },
      ask() {
        const question = choices.get().draft.trim();
        if (!question || !connection.get().canonReady) return;
        const { jurisdictions, scopeProblem } = state.get();
        if (scopeProblem) return;
        const threadId = questions.ask({ threadId: openThread.get(), question, jurisdictions });
        if (!threadId) return;
        choose({ draft: "" });
        openThread.set(threadId);
      },
    },
  };
}
