import {
  PRIOR_YEAR_RETURN_KEYS,
  type PriorYearPayer,
  type PriorYearRecurringSourcesFactValue,
} from "@openreturn/engine/facts";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ExtractedGroupBundle } from "../../../../src/mastra/workflows/ingestPriorReturn/extractors";
import {
  inspectPdf,
  slicePdfPages,
} from "../../../../src/mastra/workflows/ingestPriorReturn/pdfPages";
import type { TriagedPage } from "../../../../src/mastra/workflows/ingestPriorReturn/schemas";
import {
  buildPriorYearTaxFacts,
  type FactCollector,
} from "../../../../src/mastra/workflows/ingestPriorReturn/toFacts";
import { addRecurringSources } from "../../../../src/mastra/workflows/ingestPriorReturn/toFactsSecondary";
import {
  MAX_GROUP_PAGES,
  planExtractionGroups,
} from "../../../../src/mastra/workflows/ingestPriorReturn/triage";

const REPO_ROOT = path.resolve(__dirname, "../../../../..");
const TCB_2024_PDF = path.join(
  REPO_ROOT,
  "engine/tests/scenarios/tcb-us-010/docs/04-form-1040-2024.pdf",
);

describe("prior-year return PDF plumbing", () => {
  it("inspects page count and slices a single page cleanly", async () => {
    const bytes = new Uint8Array(readFileSync(TCB_2024_PDF));
    const inspected = await inspectPdf(bytes);
    expect(inspected.pageCount).toBe(2);

    const sliced = await slicePdfPages(bytes, [2]);
    const slicedInspect = await inspectPdf(sliced);
    expect(slicedInspect.pageCount).toBe(1);
  });

  it("rejects non-PDF bytes with a clear message", async () => {
    await expect(inspectPdf(new Uint8Array(Buffer.from("not a pdf")))).rejects.toThrow(
      /valid PDF/i,
    );
  });
});

describe("planExtractionGroups (triage planner)", () => {
  it("drops boilerplate, chunks large groups to <= MAX_GROUP_PAGES, and detects return year", () => {
    const pages: TriagedPage[] = [
      {
        page: 1,
        formCode: "boilerplate",
        taxYear: null,
        jurisdiction: "unknown",
        title: "Cover letter",
      },
      {
        page: 2,
        formCode: "form_1040",
        taxYear: 2024,
        jurisdiction: "federal",
        title: "Form 1040 p1",
      },
      {
        page: 3,
        formCode: "form_1040",
        taxYear: 2024,
        jurisdiction: "federal",
        title: "Form 1040 p2",
      },
      {
        page: 4,
        formCode: "schedule_2",
        taxYear: 2024,
        jurisdiction: "federal",
        title: "Schedule 2",
      },
      {
        page: 5,
        formCode: "schedule_a",
        taxYear: 2024,
        jurisdiction: "federal",
        title: "Schedule A",
      },
      ...Array.from({ length: 8 }, (_, idx) => ({
        page: 6 + idx,
        formCode: "schedule_e" as const,
        taxYear: 2024,
        jurisdiction: "federal" as const,
        title: `Schedule E copy ${idx + 1}`,
      })),
      {
        page: 14,
        formCode: "boilerplate",
        taxYear: null,
        jurisdiction: "unknown",
        title: "Form 8879 e-file",
      },
    ];

    const plan = planExtractionGroups(pages, 2024);
    expect(plan.detectedReturnYear).toBe(2024);
    expect(plan.boilerplatePages).toEqual([1, 14]);
    expect(plan.warnings).toEqual([]);

    const core = plan.groups.find((group) => group.kind === "federal_core");
    expect(core?.pages).toEqual([2, 3, 4]);

    const entityGroups = plan.groups.filter((group) => group.kind === "federal_entities");
    expect(entityGroups).toHaveLength(2);
    expect(entityGroups.every((group) => group.pages.length <= MAX_GROUP_PAGES)).toBe(true);
  });

  it("warns on Form 1040-X amended return or mismatched tax year", () => {
    const pages: TriagedPage[] = [
      {
        page: 1,
        formCode: "form_1040x",
        taxYear: 2023,
        jurisdiction: "federal",
        title: "Form 1040-X",
      },
    ];
    const plan = planExtractionGroups(pages, 2024);
    expect(plan.warnings.some((warning) => /1040-X/i.test(warning))).toBe(true);
    expect(plan.warnings.some((warning) => /2023/.test(warning))).toBe(true);
  });
});

describe("buildPriorYearTaxFacts", () => {
  it("converts extracted bundles into clean prior_year_return.* facts without empty/redacted fields", () => {
    const scope = { userId: "u1", filingId: "f1" };
    const facts = buildPriorYearTaxFacts(
      scope,
      2025,
      "becerra-2024.pdf",
      {
        federalCore: {
          returnYear: 2024,
          filingStatus: "married_filing_jointly",
          taxpayer: {
            firstName: "Xavier",
            lastName: "Becerra",
            ssn: "",
            occupation: "US HHS Secretary",
            bornBeforeThreshold: "yes",
            blind: "no",
          },
          spouse: {
            firstName: "Carolyn",
            lastName: "Reyes",
            ssn: "",
            occupation: "Physician",
            bornBeforeThreshold: "yes",
            blind: "no",
          },
          address: { street: "", apt: "", city: "", state: "", zip: "" },
          dependents: [],
          spouseItemizesSeparate: "unknown",
          digitalAssets: "no",
          itemized: "no",
          filedForm2555: "no",
          preparerName: "Robert J. Herrera, EA",
          form1040Lines: [
            { line: "line11", amount: 481_105 },
            { line: "line15", amount: 432_413 },
            { line: "line22", amount: 91_836 },
            { line: "line24", amount: 116_022 },
            { line: "line36", amount: 13_661 },
          ],
          schedule2Lines: [
            { line: "line4", amount: 15_000 },
            { line: "line11", amount: 1_500 },
            { line: "line12", amount: 5_000 },
            { line: "line21", amount: 24_186 },
          ],
          schedule3Lines: [],
        },
        federalSchedule1: {
          schedule1Lines: [
            { line: "line3", amount: 151_711 },
            { line: "line5", amount: 109_894 },
            { line: "line10", amount: 263_048 },
          ],
        },
        federalEntities: [
          {
            k1s: [],
            rentals: [
              {
                description: "Property A",
                address: "",
                propertyType: "single_family",
                ubia: 48_866,
                suspendedPassiveLoss: null,
                priorYearDepreciation: null,
              },
            ],
            businesses: [],
            interestPayers: [
              { name: "Sierra Savings Bank", amount: 1_240 },
              { name: "Sierra Savings Bank", amount: 310 },
              { name: " ", amount: 1_550 },
            ],
            dividendPayers: [{ name: "Capitol Brokerage", amount: 0 }],
            childcareProviders: [],
            w2Employers: [
              { name: "State of California", ein: "00-0000101", amount: 210_563.4 },
              { name: "STATE OF CALIFORNIA", ein: "", amount: 210_563.4 },
            ],
            retirementPayers: [{ name: "Delta Pension Plan", ein: "", amount: 9_000 }],
            hasHouseholdEmployee: "no",
            hasForeignAccounts: "no",
          },
        ],
        tokens: { input: 0, output: 0 },
      },
      [
        {
          id: "federal_core",
          kind: "federal_core",
          pages: [1, 2, 3],
          formCodes: ["form_1040", "schedule_2"],
        },
        {
          id: "federal_entities",
          kind: "federal_entities",
          pages: [6, 7],
          formCodes: ["schedule_b", "schedule_e"],
        },
      ],
      ["form_1040", "schedule_2", "schedule_b", "schedule_e"],
    );

    const byKey = new Map(facts.map((fact) => [fact.key, fact]));
    const form1040 = byKey.get(PRIOR_YEAR_RETURN_KEYS.form1040);
    expect(form1040?.category).toBe("prior_year_return");
    expect(form1040?.sourceNote).toContain("pp. 1, 2, 3");
    /* Redacted all-empty address must be stripped completely. */
    expect((form1040?.value as { address?: unknown }).address).toBeUndefined();
    expect(byKey.has(PRIOR_YEAR_RETURN_KEYS.schedule2)).toBe(true);
    expect(byKey.has(PRIOR_YEAR_RETURN_KEYS.entityCarryovers)).toBe(true);
    /*
     * Each printed row stays with its amount: two accounts at one bank are two rows. An amount of 0
     * was not printed. Two copies of one W-2 are one form.
     */
    expect(byKey.get(PRIOR_YEAR_RETURN_KEYS.recurringSources)?.value).toEqual({
      returnYear: 2024,
      interestPayers: [
        { name: "Sierra Savings Bank", amount: 1_240 },
        { name: "Sierra Savings Bank", amount: 310 },
      ],
      dividendPayers: [{ name: "Capitol Brokerage" }],
      w2Employers: [{ name: "State of California", amount: 210_563.4, ein: "00-0000101" }],
      retirementPayers: [{ name: "Delta Pension Plan", amount: 9_000 }],
      formsPresent: ["form_1040", "schedule_2", "schedule_b", "schedule_e"],
    });
  });

  it("takes the second copy of Schedule B or of a care provider once", () => {
    const sourcesOf = (interest: number[], line2b: number, copies: number) => {
      const part = {
        interestPayers: interest.map((amount) => ({ name: "Elliott Bay Savings Bank", amount })),
        dividendPayers: [],
        childcareProviders: [{ name: "Little Oaks", amount: 9_600 }],
        w2Employers: [],
        retirementPayers: [],
      };
      const bundle = {
        federalCore: { form1040Lines: [{ line: "line2b", amount: line2b }] },
        federalEntities: Array.from({ length: copies }, () => part),
      } as unknown as ExtractedGroupBundle;
      const scope = { userId: "u1", filingId: "f1" };
      const collector: FactCollector = {
        scope,
        filingTaxYear: 2025,
        filename: "packet.pdf",
        groups: [],
        out: [],
      };
      addRecurringSources(collector, 2024, bundle, []);
      const sources = collector.out[0]!.value as PriorYearRecurringSourcesFactValue;
      const amountsOf = (payers: PriorYearPayer[] = []) => payers.map(({ amount }) => amount);
      return [amountsOf(sources.interestPayers), amountsOf(sources.childcareProviders)];
    };
    expect(sourcesOf([12_000, 310], 12_310, 2)).toEqual([[12_000, 310], [9_600]]);
    /* Two accounts at one bank can pay the same: the line says that both count. */
    expect(sourcesOf([500, 500], 1_000, 1)[0]).toEqual([500, 500]);
  });
});
