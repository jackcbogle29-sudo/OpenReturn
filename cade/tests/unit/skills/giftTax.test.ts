import { describe, expect, it } from "vitest";
import { topicSkills } from "../../../src/skills";
import type { CadeTool } from "../../../src/tool";
import { ingestTools } from "../../../src/tools/ingest/ingestTools";
const tool = ingestTools["check-gifts"] as CadeTool;
const gift = { amount: 5000, to: ["Ben"], kind: "cash", date: "2026-02-14", owner: "giver" };
const call = async (giver: object, gifts: object[] = [gift]) =>
  tool.execute(tool.inputSchema.parse({ year: 2026, household: "single", giver, gifts }));
describe("Cade's stateless gift check", () => {
  it("loads from the return conversation and asks for decisive facts before filing history", async () => {
    const skill = topicSkills.find((topic) => topic.skill.name === "gift-tax")?.skill;
    expect(skill?.instructions).toContain("check-gifts");
    expect(skill?.instructions).toMatch(/married.*day[\share\S]+prior529[\share\S]+history/i);
    expect(skill?.instructions).toMatch(/cannot fill/i);
    const initial = await call({ status: "US" });
    expect(initial).toMatchObject({
      answers: [{ required: null, questions: [expect.stringMatching(/529/)] }],
    });
    const next = await call({
      status: "US",
      prior529: [{ year: 2025, child: "Ben", elected: 95000, filed: true }],
    });
    expect(next).toMatchObject({
      answers: [{ required: true, questions: [expect.stringMatching(/earlier/i)] }],
    });
    expect(await call({ status: "US", prior529: [] })).toMatchObject({
      answers: [{ required: false, questions: [] }],
      notice: expect.stringMatching(/state/i),
    });
  });
  it("asks for an election before assuming a fifth, or a safe harbor before saying no", async () => {
    expect(
      await call({ status: "US", prior529: [{ year: 2025, child: "Ben", elected: 95000 }] }),
    ).toMatchObject({
      answers: [{ required: null, questions: [expect.stringMatching(/filed/i)] }],
    });
    expect(
      await call({ status: "US", prior529: [] }, [
        {
          ...gift,
          kind: "Trump account",
          date: "2026-09-01",
          cashContribution: true,
          birthYear: 2017,
        },
      ]),
    ).toMatchObject({ answers: [{ required: null }] });
  });
});

describe("Cade confirms how gifts were counted", () => {
  const instructions = topicSkills.find((topic) => topic.skill.name === "gift-tax")!.skill
    .instructions;
  const giver = { status: "US", prior529: [], history: [] };

  it("reads the recipient totals back and checks for aliases before saying no", async () => {
    const ben = { ...gift, amount: 15000 };
    expect(await call(giver, [ben, { ...ben, to: ["Benjamin"] }])).toMatchObject({
      answers: [
        {
          required: false,
          totals: [
            { to: "Ben", amount: 15000 },
            { to: "Benjamin", amount: 15000 },
          ],
        },
      ],
    });
    expect(await call(giver, [ben, ben])).toMatchObject({
      answers: [{ required: true, totals: [{ to: "Ben", amount: 30000 }] }],
    });
    expect(instructions).toMatch(/read back.*totals.*before.*no/i);
  });

  it("clarifies what counts as cash for personal Trump account contributions", async () => {
    const result = await call(giver, [
      { ...gift, kind: "Trump account", date: "2026-07-09", birthYear: 2016 },
    ]);
    const methods = /cash, check, money order, or electronic funds transfer/i;
    expect(result).toMatchObject({
      answers: [{ questions: expect.arrayContaining([expect.stringMatching(methods)]) }],
    });
    expect(instructions).toMatch(methods);
  });

  it("asks who funded a joint bank account and about community property", () => {
    expect(instructions).toMatch(/joint bank account.*who put.*community property/i);
  });

  it("identifies outright gifts to a husband or wife as spouse gifts", () => {
    expect(instructions).toMatch(/kind spouse.*husband or wife/i);
    expect(instructions).toMatch(/married.*gift date.*remarr/i);
  });
});
