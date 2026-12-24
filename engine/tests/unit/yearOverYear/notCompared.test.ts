/* What is not compared, and the reason it gives. */

import { describe, expect, it } from "vitest";
import { answer, asked, check, type TwoYears } from "../../helpers/twoYears";

describe("two years that are not compared", () => {
  it("asks nothing with no return on file", () => {
    expect(check({ lines: { "form-1040.line.1z": 90_000 } })).toEqual({
      compared: "nothing",
      whyNot: null,
      settled: true,
      checklist: [],
      questions: [],
      answered: [],
      notes: [],
      lines: [],
    });
  });

  it("asks nothing of a return for another year", () => {
    const { compared, whyNot, questions } = check({
      last: { form1040: { returnYear: 2023, lines: { line1z: 90_000 } } },
    });
    expect({ compared, whyNot, questions }).toEqual({
      compared: "nothing",
      whyNot: "The return on file is for 2023, not for 2024.",
      questions: [],
    });
  });

  it("says that the list of payers may be incomplete when it adds up to less than its line", () => {
    const whyNot = (...amounts: Array<number | undefined>) =>
      check({
        last: {
          form1040: { lines: { line2b: 12_400 } },
          recurringSources: {
            interestPayers: amounts.map((amount, index) => ({ name: `Prairie ${index}`, amount })),
          },
        },
      }).whyNot;
    expect(whyNot(9_000, 100)).toBe(
      "The payers read from the 2024 return add up to $9,100 of its $12,400 of interest, so the " +
        "list of who paid may be incomplete.",
    );
    expect(whyNot(12_000, 390)).toBeNull();
    /* No payer is named below $1,500, and a page can print a name with no amount. */
    expect(whyNot()).toBeNull();
    expect(whyNot(9_000, undefined)).toBeNull();
  });

  it("does not trust a list of payers that adds up to more than its line, and skips a row with no name", () => {
    const years = (interestPayers: unknown[]): TwoYears => ({
      last: { form1040: { lines: { line2b: 1_000 } }, recurringSources: { interestPayers } },
      lines: { "form-1040.line.2b": 1_000 },
    });
    const bank = { name: "First Prairie Bank", amount: 1_000 };
    expect(check(years([bank])).whyNot).toBeNull();
    expect(check(years([bank, { ...bank, amount: 700 }])).whyNot).toContain(
      "add up to $1,700, more than its $1,000 of interest",
    );
    const { checklist } = check(years([bank, "Lakeside CU"]));
    expect(checklist.map(({ name }) => name)).toEqual(["First Prairie Bank"]);
  });

  describe("a return of somebody else", () => {
    const delphine = { firstName: "Delphine", lastName: "Okoro", ssn: "400-00-0999" };
    const unread = (rest: object = {}) => ({ ...delphine, ssn: undefined, ...rest });
    const years = (taxpayer: object, rest: object = {}, facts: TwoYears["facts"] = []) => ({
      last: {
        form1040: { taxpayer, ...rest, address: { state: "OH" }, lines: { line1z: 90_000 } },
        recurringSources: { w2Employers: [{ name: "Mill Creek Schools", amount: 90_000 }] },
      },
      facts,
    });

    it("asks only whether it is the right file, and compares nothing", () => {
      const result = check(years(delphine));
      expect(result).toMatchObject({ compared: "nothing", checklist: [], notes: [], lines: [] });
      expect(result.whyNot).toBe("The 2024 return on file is for another person.");
      expect(result.questions).toEqual([
        {
          ids: ["household.another_person"],
          ask:
            "The 2024 return on file is for Delphine Okoro, who is not on this one. Is it the " +
            "right file?",
        },
      ]);
    });

    it.each<[string, object, object]>([
      ["the number is the same", { ...delphine, ssn: "XXX-XX-0001" }, {}],
      ["the first name is the same", { ...delphine, firstName: "ROBIN", ssn: "XXX-XX-0999" }, {}],
      ["no number is read and the last name is the same", unread({ lastName: "SAMPLE" }), {}],
      ["no number is read and a marriage added a name", unread({ lastName: "Okoro-Sample" }), {}],
      ["no number and no last name are read", unread({ lastName: undefined }), {}],
      [
        "the filer was the spouse",
        delphine,
        { spouse: { firstName: "Robin", ssn: "400-00-0001" } },
      ],
      ["the spouse's number is masked", delphine, { spouse: { firstName: "Ari" } }],
    ])("compares when %s", (_what, taxpayer, rest) => {
      expect(check(years(taxpayer, rest)).compared).toBe("all");
    });

    /* The desktop reader leaves the number out. */
    it("asks when no number is read and both names are another's", () => {
      expect(check(years(unread())).questions.map(({ ids }) => ids)).toEqual([
        ["household.another_person"],
      ]);
      const ari = { firstName: "Ari", lastName: "Okoro" };
      expect(check(years(unread(), { spouse: ari })).compared).toBe("nothing");
      expect(check(years(unread(), { spouse: { ...ari, firstName: "Robin" } })).compared).toBe(
        "all",
      );
    });

    it.each<[string, string, string, string]>([
      ["asks about a namesake", "666-00-4567", "400-00-0001", "nothing"],
      ["asks with the same last four digits", "666-00-0001", "400-00-0001", "nothing"],
      ["asks about three other digits", "400-00-0234", "400-00-0001", "nothing"],
      ["takes two other digits for a misread", "400-00-0023", "400-00-0001", "all"],
      ["takes a masked number for theirs", "XXX-XX-4567", "400-00-0001", "all"],
      [
        "knows that an ITIN can become a Social Security number",
        "900-00-4567",
        "400-00-0001",
        "all",
      ],
    ])("%s", (_what, ssn, taxpayerSSN, compared) => {
      const robin = { firstName: "Robin", lastName: "Sample", ssn };
      const result = check({ ...years(robin), info: { taxpayerSSN: taxpayerSSN as never } });
      expect(result.compared).toBe(compared);
      if (compared === "all") return;
      expect(result.questions.map(({ ask }) => ask)).toEqual([
        "The 2024 return on file is for Robin Sample, with a Social Security number that is not " +
          "yours. Is the return yours, or a relative's of the same name?",
      ]);
    });

    it("compares when the taxpayer says that it is theirs", () => {
      const said = (outcome: "expected" | "not_sure") =>
        check(years(delphine, {}, [answer("household.another_person", null, null, outcome)]));
      expect(said("expected").compared).toBe("all");
      expect(said("not_sure")).toMatchObject({ compared: "nothing", questions: [] });
    });
  });

  it("compares no amount of a return whose cents were read as dollars", () => {
    const now = { "form-1040.line.1z": 220_000, "form-1040.line.2b": 700 };
    const years = (times: number, dividends = 3_000): TwoYears => ({
      last: {
        form1040: {
          lines: { line1z: 212_300 * times, line2b: 740 * times, line3b: 2_790 * times },
        },
      },
      lines: { ...now, "form-1040.line.3b": dividends },
    });
    const misread = check(years(100));
    expect(misread).toMatchObject({ compared: "sources_only", questions: [], lines: [] });
    expect(misread.whyNot).toContain("about 100 times this year's");
    expect(check(years(1))).toMatchObject({ compared: "all", whyNot: null });
    const home = {
      ...years(100).last,
      scheduleA: { line8a: 900_000, line5b: 400_000 },
    };
    const facts: TwoYears["facts"] = [
      ["d", "mortgage.interest_form_1098", 0],
      ["d", "state_local_tax.real_estate", 0],
    ];
    expect(check({ ...years(100), last: home, facts }).questions[0]!.ask).toBe(
      "You paid mortgage interest and property tax in 2024, and this return has none for 2025. Did " +
        "you sell the home?",
    );
    /* One line that is not 100 times this year's: the fall is real. */
    expect(check(years(100, 200_000)).compared).toBe("all");
  });

  it("does not take a row for another page as a payer", () => {
    const attached = { name: "See attached statement", amount: 12_400 };
    const { whyNot, checklist, questions } = check({
      last: {
        form1040: { lines: { line2b: 12_400 } },
        recurringSources: { interestPayers: [attached] },
      },
    });
    expect(whyNot).toContain("add up to $0 of its $12,400 of interest");
    expect(checklist.map(({ id, status }) => [id, status])).toEqual([["line.interest", "waiting"]]);
    expect(questions.map(({ ids }) => ids)).toEqual([["line.interest"]]);
  });

  it("compares no line of a return whose income does not add up", () => {
    const last = {
      form1040: { lines: { line1z: 90_000, line9: 190_000 } },
      entityCarryovers: { k1s: [{ entityName: "Lakeview Partners LP" }] },
    };
    const result = check({ last });
    expect(result.compared).toBe("sources_only");
    expect(result.whyNot).toContain("do not add up to its line 9");
    expect(result.questions).toEqual([
      {
        ids: ["form.k1.lakeview-partners"],
        ask:
          "Your 2024 return had Lakeview Partners LP (a K-1), and none for 2025 is here. Did you " +
          "still have a share in it in 2025?",
      },
    ]);
    expect(result.lines).toEqual([]);
    /* Nor is an amount of a payer told or compared. */
    const banks = ["First Prairie Bank", "Harbor Ridge"].map((name) => ({ name, amount: 46_200 }));
    const unread = check({
      last: {
        form1040: { lines: { line2b: 92_400, line9: 924 } },
        recurringSources: { interestPayers: banks },
      },
      info: { interestPayers: [{ payerName: "Harbor Ridge", amount: 450 }] },
    });
    expect(unread.questions.map(({ ids }) => ids)).toEqual([
      ["form.investment.first-prairie-bank"],
    ]);
    expect(unread.questions[0]!.ask).toContain("had First Prairie Bank (interest), and no");
    expect(check({ last: { form1040: { lines: { line9: undefined } } } }).whyNot).toMatch(
      /^The total/,
    );
    /* $10 is rounding. */
    const near = { form1040: { lines: { line1z: 90_000, line9: 90_010 } } };
    expect(asked({ last: near })).toEqual(["line.wages"]);
  });
});
