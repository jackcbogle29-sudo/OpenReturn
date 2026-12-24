import {
  AMT_KEYS,
  BOND_PREMIUM_ELECTION_KEY,
  CA_RETURN_AMOUNT_KEYS,
  caScheduleCaAdditionKey,
  type DisasterRetirementFactValue,
  type EarlierForm8915F,
  EIC_KEYS,
  FORM_8862_KEYS,
  type HomePurchaseDistribution,
  isDisasterRetirementFactKey,
  makeDisasterRetirementFactKey,
  makeTaxableOidKey,
  OID_AS_PRINTED_KEY,
  type PlanAndIraAmounts,
  type QualifiedDisaster,
} from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import { topicSkills } from "../../../../src/mastra/skills";
import { brokerage1099Skill } from "../../../../src/mastra/skills/brokerage1099";
import { creditQuestionsSkill } from "../../../../src/mastra/skills/creditQuestions";
import { form1099OidSkill } from "../../../../src/mastra/skills/form1099Oid";
import { form1099RSkill } from "../../../../src/mastra/skills/form1099R";
import { realEstateSaleSkill } from "../../../../src/mastra/skills/realEstateSale";
import { rentalSkill } from "../../../../src/mastra/skills/rental";
import type { MainHomeAnswers } from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import { ingestTools, ingestToolSet } from "../../../../src/mastra/tools/ingest/ingestTools";

const toolIdsOf = (tools: Record<string, { id: string }>) =>
  Object.values(tools).map((tool) => tool.id);

/*
 * The ingest tools are not in Cade's prompt: he loads one by the id its
 * skill names. A tool that no skill names can never be called.
 */
describe("topic skills", () => {
  it("names every ingest tool in a skill", () => {
    const named = new Set(topicSkills.flatMap((topic) => toolIdsOf(topic.tools)));
    const missing = toolIdsOf(ingestTools).filter((id) => !named.has(id));
    expect(missing).toEqual([]);
  });

  it("uses only tools Cade can load", () => {
    const loadable = new Set(toolIdsOf(ingestTools));
    const unknown = topicSkills
      .flatMap((topic) => toolIdsOf(topic.tools))
      .filter((id) => !loadable.has(id));
    expect(unknown).toEqual([]);
  });

  it("tells Cade to load each of a skill's tools", () => {
    for (const topic of topicSkills) {
      for (const id of toolIdsOf(topic.tools)) {
        expect(topic.skill.instructions, topic.skill.name).toContain(`"${id}"`);
      }
    }
  });

  /*
   * The engine waits for each EIC and Form 8862 answer; a key the skill does
   * not name is a question Cade cannot ask. The denial question names Form
   * 8862's exception (a credit since allowed again on a Form 8862).
   */
  it("names every EIC and Form 8862 answer in the credit questions", () => {
    const eicKeys = [
      ...Object.values(EIC_KEYS),
      ...Object.values(FORM_8862_KEYS).filter((key) => key.startsWith("eic.")),
    ];
    const missing = eicKeys.filter((key) => !creditQuestionsSkill.skill.instructions.includes(key));
    expect(missing).toEqual([]);
    expect(creditQuestionsSkill.skill.instructions).toContain("not allowed again since");
  });

  /* The description brings Cade to the skill; the instructions tell him how to ask. */
  it("names every answer that interest on a 1099-INT or a 1099-OID waits for", () => {
    const oidKeys = [
      OID_AS_PRINTED_KEY,
      makeTaxableOidKey(""),
      caScheduleCaAdditionKey("2b"),
      AMT_KEYS.privateActivityBondOid,
    ];
    const missingFrom = (topic: typeof form1099OidSkill | typeof brokerage1099Skill, key: string) =>
      [topic.skill.description, topic.skill.instructions].some((text) => !text.includes(key));
    expect(oidKeys.filter((key) => missingFrom(form1099OidSkill, key))).toEqual([]);
    expect(missingFrom(brokerage1099Skill, BOND_PREMIUM_ELECTION_KEY)).toBe(false);
  });

  it("tells Cade what to do with each list that ingest-1099-oid returns", () => {
    const lists = ["otherBonds", "askAgain"];
    const { instructions } = form1099OidSkill.skill;
    expect(lists.filter((list) => !instructions.includes(`\`${list}\``))).toEqual([]);
    // ingest-1099-int and ingest-1099-div return it too.
    expect(brokerage1099Skill.skill.instructions).toContain("`askAgain`");
  });

  /*
   * No 1099-R prints a qualified disaster distribution, so the engine reads
   * Form 8915-F from one fact that Cade records (#1121). The records below
   * make the type check fail when the fact gains or renames a field, and the
   * test fails when the skill does not name it.
   */
  it("names every field of the Form 8915-F fact in the 1099-R skill", () => {
    const form: Record<keyof DisasterRetirementFactValue, true> = {
      owner: true,
      disasterYear: true,
      disasters: true,
      qualifiedDisasterDistributions: true,
      homePurchaseDistributions: true,
      electNotToSpread: true,
      lastYearForm: true,
      formTwoYearsAgo: true,
      excessRepaymentCarriedBack: true,
      repaymentsThisYear: true,
    };
    const disaster: Record<keyof QualifiedDisaster, true> = {
      femaNumber: true,
      declarationDate: true,
      beginningDate: true,
      endingDate: true,
      mainHomeInAreaWithLoss: true,
      onEarlierForm8915F: true,
      earlierQualifiedDisasterDistributions: true,
    };
    const homePurchase: Record<keyof HomePurchaseDistribution, true> = {
      distributionKey: true,
      amount: true,
      date: true,
      repaid: true,
      repaymentDate: true,
    };
    const earlierForm: Record<keyof EarlierForm8915F, true> = {
      line11: true,
      line11Checked: true,
      line13: true,
      line14: true,
      line22: true,
      line22Checked: true,
      line24: true,
      line25: true,
    };
    const amounts: Record<keyof PlanAndIraAmounts, true> = { plan: true, ira: true };
    const instructions = form1099RSkill.skill.instructions;
    const fields = [form, disaster, homePurchase, earlierForm, amounts].flatMap(Object.keys);
    expect(fields.filter((field) => !instructions.includes(field))).toEqual([]);
    expect(instructions).toContain(makeDisasterRetirementFactKey(""));
    expect(isDisasterRetirementFactKey(makeDisasterRetirementFactKey("taxpayer-2025"))).toBe(true);
    expect(instructions).toContain(makeDisasterRetirementFactKey("taxpayer-2025"));
  });

  /* The skill says when to ask each answer of the home sale exclusion; the tool's schema says what it means. */
  it("names every answer of the home sale exclusion in the real estate sale skill", () => {
    const answers: Record<keyof MainHomeAnswers, true> = {
      ownershipTestMet: true,
      useTestMet: true,
      excludedGainOnAnotherHomeWithinTwoYears: true,
      spouseUseTestMet: true,
      spouseExcludedGainOnAnotherHomeWithinTwoYears: true,
      nonqualifiedUseAfter2008: true,
      nonqualifiedUse: true,
      ownedFrom: true,
      depreciationBeforeMay1997: true,
      claimsPartialExclusion: true,
      partialExclusion: true,
      businessOrRentalPartOutsideLivingArea: true,
      acquiredInLikeKindExchangeWithinFiveYears: true,
      subjectToExpatriateTax: true,
      survivingSpouseWithinTwoYears: true,
      lateSpouseMetTests: true,
      sellerFinanced: true,
      vacantLandOrRemainderInterest: true,
      electsToReportGain: true,
      peaceCorpsServiceWithinFiveYears: true,
    };
    const { instructions } = realEstateSaleSkill.skill;
    const unnamed = Object.keys(answers).filter((name) => !instructions.includes(`\`${name}\``));
    expect(unnamed).toEqual([]);
    expect(instructions).toContain(`\`${CA_RETURN_AMOUNT_KEYS.withholding593}\``);
  });

  /* A rental's fact is pending for several answers: the skill says which form asks for which. */
  it("says what a pending rental waits for, and names no decision that is never pending", () => {
    const { instructions } = rentalSkill.skill;
    expect(instructions).toContain("Form 461");
    expect(instructions).toContain("`ownerDiedThisYear`");
    expect(instructions).not.toMatch(/`pendingDecisions` lists[^.]*must_file_3801`/);
  });

  it("gives each skill its own name", () => {
    const names = topicSkills.map((topic) => topic.skill.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("gives each loadable tool its own id", () => {
    const ids = [...ingestToolSet].map((tool) => tool.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
