import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { alexScenario } from "../../engine/tests/scenarios/alex/index";
import { adelornaScenario } from "../../engine/tests/scenarios/synthetic/adelorna/index";
import { falendreScenario } from "../../engine/tests/scenarios/synthetic/falendre/index";
import { malenarinScenario } from "../../engine/tests/scenarios/synthetic/malenarin/index";
import type { Scenario } from "../../engine/tests/types";
import { handleEngineRequest } from "../src/engine/engine.worker";
import { ConversationStart, ShowCaliforniaInChat } from "../src/ui/chat/ConversationStart";
import { DeductionsStrip } from "../src/ui/DeductionsStrip";
import { HomeView } from "../src/ui/HomeView";
import { ReturnInspector } from "../src/ui/inspector/ReturnInspector";
import { OverviewView } from "../src/ui/OverviewView";

const noop = () => {};

async function screens({ name, taxYear, facts, decisions }: Scenario) {
  const result = await handleEngineRequest({
    id: 1,
    type: "evaluate",
    inputs: { filing: { id: name, taxYear }, facts, decisions },
  });
  if (!result.ok || result.type !== "evaluate") throw new Error("Expected a return summary");
  const { summary } = result;
  const filing = {
    id: name,
    taxYear,
    title: name,
    demo: false,
    ownerId: "local",
    status: "draft",
    createdAt: "",
  };
  const home = createElement(HomeView, {
    filings: [filing],
    cards: { [name]: summary },
    firstName: null,
    demoMode: false,
    lastYearPicture: null,
    documentCount: 0,
    modelReady: false,
    onOpenFiling: noop,
    onNavigate: noop,
    onCreateBlank: noop,
    onSwitchUser: noop,
  });
  const overview = createElement(OverviewView, {
    filing,
    summary,
    openQuestions: [],
    documentsToUse: 0,
    onAttachRequiredDoc: noop,
    onNavigate: noop,
    onSelectForm: noop,
  });
  const side = createElement(ReturnInspector, { summary, plan: [], openQuestions: [] });
  const chat = createElement(ConversationStart, {
    conversation: "return",
    filingTitle: name,
    onSend: noop,
  });
  const strip = createElement(DeductionsStrip, { deductions: summary.deductions });
  const inChat = (child: React.ReactNode) =>
    createElement(ShowCaliforniaInChat, { value: summary.showCalifornia }, child);
  return [home, overview, side, inChat(chat), inChat(strip)].map((screen) =>
    renderToStaticMarkup(screen),
  );
}

describe("California on the return screens", () => {
  it("shows only federal figures and prompts once no California form files", async () => {
    const pages = await screens(falendreScenario);
    for (const page of pages) expect(page).not.toMatch(/California|CA 540/);
    const [home, overview, side, chat, strip] = pages;
    expect(home).toContain("Federal refund");
    expect(home).toContain("mt-4 grid grid-cols-2");
    expect(overview).toContain("grid-cols-3 border-b");
    expect(overview).toContain("grid-cols-1 gap-4");
    expect(overview).toContain("federal return to Documents");
    expect(side).toContain("Federal Wages");
    expect(chat).toContain("Form 1040");
    expect(strip).toContain("Federal");
  });

  it.each([
    ["540", alexScenario],
    ["540NR", malenarinScenario],
    ["540 2EZ", adelornaScenario],
    [
      "undecided despite a Texas address",
      {
        ...falendreScenario,
        decisions: falendreScenario.decisions.filter(
          (row) =>
            row.decisionKey !== "decisions.scope.must_file_ca_540" &&
            row.decisionKey !== "decisions.scope.ca_residency",
        ),
      },
    ],
  ] as const)("keeps California for %s", async (kind, scenario) => {
    const [home, overview, side, chat, strip] = await screens(scenario);
    expect(home).toContain("Federal and California");
    expect(overview).toContain("federal and California return to Documents");
    expect(overview).toContain("grid-cols-4");
    expect(side).toContain("California");
    expect(chat).toContain("Form 1040 and CA 540");
    expect(strip).toContain("California");
    if (kind === "540") expect(side).toContain("$3");
    if (kind === "540NR" || kind === "540 2EZ") {
      expect(side.replace(/<[^>]*>/g, "")).toContain("California Refund—");
    }
  });
});
