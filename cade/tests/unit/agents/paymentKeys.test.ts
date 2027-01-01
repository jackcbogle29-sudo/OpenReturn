import {
  CA_PAYMENT_KEYS,
  ESTIMATED_TAX_KEYS,
  makeEstimatedTaxPaymentFactKey,
} from "@openreturn/engine/facts";
import { expect, it } from "vitest";
import { cadeInstructions } from "../../../src/agents/cade.instructions";
import { californiaResidentSkill } from "../../../src/skills/californiaResident";

const california = californiaResidentSkill.skill.instructions;

const paymentQuestion = cadeInstructions
  .split("\n")
  .find((line) => line.startsWith("- **Federal payments**"));

it("loads the California skill before asking about both returns' payments", () => {
  expect(paymentQuestion).toContain(
    "When California files, load `california-resident` for the California payment keys before asking one question for both returns.",
  );
});

it("excludes card fees from federal and California payments", () => {
  expect(paymentQuestion).toContain(
    "Leave a card's processing fee out of payments on both returns.",
  );
});

/* A key the prompt leaves out or spells wrong is an amount the return never sees. */
it.each([
  makeEstimatedTaxPaymentFactKey("<slug>"),
  ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied,
  ESTIMATED_TAX_KEYS.extensionPayment,
])("Cade's main instructions name %s", (key) => {
  expect(cadeInstructions).toContain(`\`${key}\``);
  expect(california).not.toContain(key);
});

it.each([
  CA_PAYMENT_KEYS.estimatedTax,
  CA_PAYMENT_KEYS.priorYearOverpaymentApplied,
  CA_PAYMENT_KEYS.extensionPayment,
])("only the California skill names %s", (key) => {
  expect(california).toContain(`\`${key}\``);
  expect(cadeInstructions).not.toContain(key);
});
