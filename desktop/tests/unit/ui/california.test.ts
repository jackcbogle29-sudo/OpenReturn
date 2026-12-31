/* Draw the five return views over the saved answers, including both engine summaries. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { alexScenario } from "../../../../engine/tests/scenarios/alex/index";
import type { Scenario } from "../../../../engine/tests/scenarios/index";
import { porterScenario } from "../../../../engine/tests/scenarios/porter/index";
import { adelornaScenario } from "../../../../engine/tests/scenarios/synthetic/adelorna/index";
import { falendreScenario } from "../../../../engine/tests/scenarios/synthetic/falendre/index";
import { malenarinScenario } from "../../../../engine/tests/scenarios/synthetic/malenarin/index";
import { ReturnScreens } from "../../../src/ui/app/ReturnScreens";
import { HomeView } from "../../../src/ui/HomeView";
import { InspectorPane } from "../../../src/ui/InspectorPane";
import { createNavigation } from "../../../src/viewModels/navigation";
import { openTestApp } from "../support/appModel";

async function screens({ name, taxYear, facts, decisions }: Scenario) {
  const { model } = await openTestApp();
  const filing = await model.store.createFiling(taxYear, name);
  for (const fact of facts)
    await model.store.recordFact(filing.id, taxYear, { ...fact, sourceNote: "Sample" });
  for (const answer of decisions)
    await model.store.recordDecision(filing.id, taxYear, { ...answer, sourceNote: "Sample" });
  await model.returnList.load();
  const nav = createNavigation();
  const home = () => renderToStaticMarkup(createElement(HomeView, { model, nav }));
  const draw = (section: "overview" | "chat" | "deductions") => {
    nav.show(section);
    return renderToStaticMarkup(createElement(ReturnScreens, { model, nav, filing, section }));
  };
  const first = home();
  await model.returns.refresh(filing);
  await model.homeReturns.refresh(filing);
  const summary = draw("overview");
  const chat = draw("chat");
  return {
    first,
    home: home(),
    summary,
    panel: renderToStaticMarkup(createElement(InspectorPane, { model, nav })),
    chat,
    deductions: draw("deductions"),
  };
}

it("leaves only the federal figures and prompts once every California form is ruled out", async () => {
  const { first, ...shown } = await screens(falendreScenario);
  expect(first).toContain("Calculating…");
  expect(first).toContain("Federal and California");
  for (const [view, html] of Object.entries(shown))
    expect.soft(html.match(/California|CA 540|state-ca/g), view).toBeNull();
  expect(shown.home).toContain("Tax year 2025 · Federal<");
  expect(shown.home).toContain("$168,000");
  expect(shown.home).toContain("$2,139"); // $27,500 withheld less $25,361 tax.
  expect(shown.summary).toContain("Add last year&#x27;s return to Documents, as a PDF.");
  expect(shown.panel).toContain("Federal Refund");
  expect(shown.chat).toContain("Walk me through my current Form 1040 numbers.");
  expect(shown.deductions).toContain("Federal");
});

function keepsCalifornia(shown: Awaited<ReturnType<typeof screens>>) {
  expect(shown.home).toContain("Federal and California");
  expect(shown.summary).toMatch(/California (Owed|Refund)/);
  expect(shown.panel).toMatch(/California (Owed|Refund)/);
  expect(shown.chat).toContain("Form 1040 and CA 540 numbers.");
  expect(shown.deductions).toContain("California");
}

it.each([alexScenario, malenarinScenario, adelornaScenario, porterScenario])(
  "keeps California when a form files or is still undecided ($name)",
  async (sample) => keepsCalifornia(await screens(sample)),
);

it("keeps California for a Texas address without the California decisions", async () => {
  const decisions = falendreScenario.decisions.filter(
    ({ decisionKey }) =>
      decisionKey !== "decisions.scope.must_file_ca_540" &&
      decisionKey !== "decisions.scope.ca_residency",
  );
  keepsCalifornia(await screens({ ...falendreScenario, decisions }));
});

it("keeps California when Schedule CA alone files", async () => {
  const sample = falendreScenario;
  const schedule = {
    ...sample.decisions[0],
    decisionKey: "decisions.scope.must_file_schedule_ca",
    decision: true,
    rationale: "Schedule CA still required",
  };
  const shown = await screens({ ...sample, decisions: [...sample.decisions, schedule] });
  expect(shown.summary).toContain("state-ca");
  keepsCalifornia(shown);
});
