/*
 * 2025 Form 540NR booklet, p. 4 (ca-540nr-booklet-2025::sec::do-i-have-to-file::b01):
 * "If you are a nonresident of California and received income in 2025 with
 * sources in California, go to Step 1." Ask about filing, not how much to allocate.
 */
import { describe, expect, it } from "vitest";
import {
  makeForm1099SFactKey,
  makePartnershipK1FactKey,
  makeRealEstateSaleFactKey,
  makeRentalFactKey,
  RENTAL_KEYS,
} from "../../../../../src/facts/index.js";
import { pendingInputs, readyToFile } from "../../../../../src/index.js";
import { makeResolverInputs } from "../../../../../src/resolverInputs.js";
import { form540MustFile, form540NRMustFile } from "../../../../../src/state/ca/540nr/mustFile.js";
import { falendreScenario as texas } from "../../../../scenarios/synthetic/falendre/index.js";
import { evaluateVariant } from "./variant.js";

const residency = "decisions.scope.ca_residency";
const resident = "decisions.scope.must_file_ca_540";
const nonresident = "decisions.scope.must_file_540nr";
const rental = (state?: string) => ({
  key: makeRentalFactKey("orchard"),
  category: "rental",
  value: {
    propertyType: "single_family",
    address:
      state === undefined
        ? undefined
        : { street: "1 Example Lane", city: "Fresno", state, zip: "93701" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 12000,
    expenses: {},
    activeParticipation: true,
    materiallyParticipated: false,
    allInvestmentAtRisk: true,
    tradeOrBusiness: false,
    qualifiedBusiness: false,
    priorYearUnallowedLoss: 0,
    disposedOfEntirely: false,
  },
});

describe("a full-year Texan's return", () => {
  it("is ready with the same federal lines without an answer about Form 540", () => {
    const original = evaluateVariant(texas);
    const run = evaluateVariant(texas, {}, { [resident]: undefined });
    expect(run.pending).toEqual([]);
    expect(readyToFile(pendingInputs(run.result))).toBe(true);
    const filed = [...run.result.forms.keys()].filter(run.files).sort();
    expect(filed).toEqual(["form-1040", "schedule-a"]);
    // Her only wages and withholding are W-2 boxes 1 and 2.
    expect(run.value("form-1040.line.1a")).toBe(168000);
    expect(run.value("form-1040.line.25a")).toBe(27500);
    for (const id of filed) {
      expect(run.result.forms.get(id)?.fields.map((field) => field.result)).toEqual(
        original.result.forms.get(id)?.fields.map((field) => field.result),
      );
    }
  });

  it.each([undefined, false])(
    "asks only about 540NR for Fresno rent with Form 540 answered %s",
    (answer) => {
      const property = { ...texas.facts[0]!, id: "f-rental", ...rental("CA") };
      const answers = [RENTAL_KEYS.realEstateProfessional, RENTAL_KEYS.paymentsRequire1099].map(
        (key) => ({ ...texas.facts[0]!, id: key, key, category: "rental", value: false }),
      );
      const withRent = { ...texas, facts: [...texas.facts, property, ...answers] };
      const run = evaluateVariant(withRent, {}, { [resident]: answer });
      expect(run.pending).toEqual([nonresident]);
      expect(readyToFile(pendingInputs(run.result))).toBe(false);
      expect(run.files("form-540")).toBe(false);
    },
  );
});

type Fact = { key: string; category: string; value: unknown };
function filing(facts: Fact[], answers: Record<string, unknown> = {}) {
  const inputs = makeResolverInputs({
    facts,
    decisions: Object.entries({ [residency]: "non_resident", ...answers }).map(
      ([decisionKey, decision]) => ({ decisionKey, decision }),
    ),
  });
  return [form540MustFile(inputs).value, form540NRMustFile(inputs).value];
}

const partnership = {
  category: "k1",
  key: makePartnershipK1FactKey("orchard"),
  value: {
    form: "1065",
    entityName: "Example Orchard",
    entityEin: "00-0000000",
    boxes: [{ box: "1", amount: 1200 }],
  },
};
const sale = {
  category: "capital_gains",
  key: makeRealEstateSaleFactKey("land"),
  value: {
    description: "Orchard in Fresno, CA",
    use: "investment",
    dateAcquired: "01/02/2019",
    dateSold: "03/04/2025",
    basis: 5000,
    grossProceeds: 8000,
  },
};
const proceeds = {
  category: "other",
  key: makeForm1099SFactKey("orchard", "sale"),
  value: { box2: 8000, box3: "Orchard in Austin, TX" },
};

describe("a filing decision, never a guess from a mailing address or description", () => {
  it.each([partnership, sale, proceeds, rental(), rental(" ")])(
    "checks the source of $key only if unanswered",
    (fact) => {
      expect(filing([fact])).toEqual([false, undefined]);
      expect(filing([fact], { [resident]: false })).toEqual([false, false]);
    },
  );

  it("distinguishes a known out-of-state rental from a California property even among other records", () => {
    const mailing = { category: "identity", key: "identity.address.state", value: "CA" };
    expect(filing([mailing, rental("TX")])).toEqual([false, false]);
    expect(filing([rental("California")], { [resident]: false })).toEqual([false, undefined]);
    expect(filing([sale, rental(" ca ")], { [resident]: false })).toEqual([false, undefined]);
  });

  it.each([true, false])("settles the nonresident return with its own answer %s", (answer) => {
    expect(filing([rental("CA"), partnership, proceeds], { [nonresident]: answer })).toEqual([
      false,
      answer,
    ]);
  });

  it("preserves the existing questions before residency and for full- and part-year residents", () => {
    expect(filing([rental("CA")], { [residency]: undefined })).toEqual([undefined, false]);
    expect(filing([rental("CA")], { [residency]: "full_year" })).toEqual([undefined, false]);
    expect(filing([rental("CA")], { [residency]: "part_year" })).toEqual([undefined, undefined]);
  });
});
