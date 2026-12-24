/* Who paid the taxpayer last year, held against this year's forms. */

import { describe, expect, it } from "vitest";
import { makePartnershipK1FactKey } from "../../../src/facts";
import { asked, check, type TwoYears } from "../../helpers/twoYears";

const w2 = (name: string, box1: number, ein = "00-0000101"): [string, string, unknown] => [
  "wages",
  `employer.${name.toLowerCase().replaceAll(" ", "-")}`,
  { employerName: name, employerEin: ein, box1, box2: 0 },
];
const interest = (payerName: string, amount: number) => ({ payerName, amount });

describe("who paid the taxpayer", () => {
  const banks = {
    form1040: { lines: { line2b: 3_000 } },
    recurringSources: {
      interestPayers: [
        { name: "First Prairie Bank, N.A.", amount: 1_840 },
        { name: "Harbor Ridge", amount: 700 },
        { name: "Harbor Ridge", amount: 445 },
        { name: "Tiny Savings Bank", amount: 15 },
      ],
    },
  };

  it("asks about a missing form, once, and names the new payer beside it", () => {
    const years: TwoYears = {
      last: banks,
      lines: { "form-1040.line.2b": 1_145 },
      info: {
        interestPayers: [
          interest("HARBOR RIDGE BROKERAGE LLC", 1_145),
          interest("Crestline Bank", 9),
        ],
      },
    };
    const result = check(years);
    expect(result.questions.map(({ ids }) => ids)).toEqual([
      ["form.investment.first-prairie-bank"],
    ]);
    expect(result.questions[0]!.ask).toBe(
      "Your 2024 return had First Prairie Bank, N.A. ($1,840 of interest), and no 2025 form from " +
        "them is here (new in 2025: Crestline Bank). Did they pay you anything in 2025, even for " +
        "part of the year?",
    );
    expect(result.checklist.map(({ name, status }) => [name, status])).toEqual([
      ["First Prairie Bank, N.A.", "waiting"],
      ["Harbor Ridge", "in"],
      ["Tiny Savings Bank", "not_expected"],
    ]);
    expect(result.notes).toContainEqual({
      id: "note.small_source",
      text:
        "No 2025 form is here from Tiny Savings Bank ($15 of interest). A payer need not send a " +
        "form under $10. Any interest is income, even with no form.",
    });
  });

  it("asks about a second account when half of a payer's interest is gone", () => {
    const years = (amount: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: {
          interestPayers: [
            { name: "Harbor Ridge", amount: 1_500 },
            { name: "Harbor Ridge", amount: 500 },
          ],
        },
      },
      lines: { "form-1040.line.2b": amount },
      info: { interestPayers: [interest("Harbor Ridge", amount)] },
    });
    /* One form where there were two: a third gone is more than the rates explain. */
    expect(asked(years(1_400))).toEqual(["form.investment.harbor-ridge.interest_fell"]);
    expect(asked(years(1_401))).toEqual([]);
  });

  it("asks when half is gone from one account, and takes a form with no taxable amount as in", () => {
    const years = (amount: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: { interestPayers: [{ name: "Harbor Ridge", amount: 2_000 }] },
      },
      lines: { "form-1040.line.2b": amount },
      facts: [
        ["investment_income", "account.a.interest", { payerName: "Harbor Ridge", box8: 900 }],
      ],
      info: { interestPayers: amount > 0 ? [interest("Harbor Ridge", amount)] : [] },
    });
    expect(asked(years(1_001))).toEqual([]);
    for (const amount of [1_000, 0]) {
      expect(asked(years(amount))).toEqual(["form.investment.harbor-ridge.interest_fell"]);
    }
  });

  it("takes an account that moved to a new payer during the year as whole", () => {
    const years = (moved: number): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 2_000 } },
        recurringSources: { interestPayers: [{ name: "Harbor Ridge", amount: 2_000 }] },
      },
      lines: { "form-1040.line.2b": 800 + moved },
      info: {
        interestPayers: [interest("Harbor Ridge", 800), interest("Crestline Bank", moved)],
      },
    });
    const fell = ["form.investment.harbor-ridge.interest_fell"];
    expect(asked(years(201))).toEqual([]);
    expect(asked(years(200))).toEqual(fell);
    /* A K-1's row of Schedule B is no new payer. */
    const k1: [string, string, unknown] = [
      "k1",
      makePartnershipK1FactKey("crestline"),
      { form: "1065", entityName: "Crestline Bank", entityEin: "00-0000103", boxes: [] },
    ];
    expect(asked({ ...years(900), facts: [k1] })).toEqual(fell);
  });

  it("asks about a second form when half of what a custodian or an employer paid is gone", () => {
    const years = (box1: number): TwoYears => ({
      last: {
        form1040: { lines: { line1z: 90_000, line5b: 40_000 } },
        recurringSources: {
          w2Employers: [{ name: "Old Mill Co", amount: 90_000 }],
          retirementPayers: [
            { name: "Prairie Custody", amount: 25_000 },
            { name: "Prairie Custody", amount: 15_000 },
          ],
        },
      },
      lines: { "form-1040.line.1z": 2 * box1, "form-1040.line.5a": box1 },
      facts: [
        w2("Old Mill", 2 * box1),
        ["retirement", "payer.a.distributions.code-7", { payerName: "Prairie Custody", box1 }],
      ],
    });
    expect(asked(years(20_000))).toEqual([
      "form.wages.old-mill.fell",
      "form.retirement.prairie-custody.fell",
    ]);
    expect(asked(years(46_000))).toEqual([]);
  });

  /* Last year's packet with W-2 copies, and one without: the same bar. */
  it.each([true, false])("asks when the pay fell by a fifth (employer named: %s)", (isNamed) => {
    const years = (box1: number): TwoYears => ({
      last: {
        form1040: { lines: { line1z: 100_000 } },
        recurringSources: isNamed ? { w2Employers: [{ name: "Old Mill", amount: 100_000 }] } : {},
      },
      lines: { "form-1040.line.1z": box1 },
      facts: [w2("Old Mill", box1)],
    });
    const id = isNamed ? "form.wages.old-mill.fell" : "line.wages";
    expect(asked(years(80_000))).toEqual([id]);
    expect(asked(years(80_001))).toEqual([]);
  });

  it("asks for a second W-2 from $1,000 less, whatever a new employer paid", () => {
    const years = (box1: number): TwoYears => ({
      last: {
        form1040: { lines: { line1z: 83_000 } },
        recurringSources: {
          w2Employers: [68_000, 15_000].map((amount) => ({ name: "Pocket Schools", amount })),
        },
      },
      lines: { "form-1040.line.1z": box1 + 40_000 },
      facts: [w2("Pocket Schools", box1), w2("New Mill Works", 40_000, "00-0000102")],
    });
    expect(asked(years(82_000))).toEqual(["form.wages.pocket-schools.fell"]);
    expect(asked(years(82_001))).toEqual([]);
    expect(check(years(70_000)).questions[0]!.ask).toBe(
      "The 2025 forms from Pocket Schools ($83,000 of wages on 2 forms in 2024, $70,000 in " +
        "2025) show less than in 2024. Is there another form from them?",
    );
  });

  it("asks about the wages line when a new job hides falls at two employers", () => {
    const years: TwoYears = {
      last: {
        form1040: { lines: { line1z: 200_000 } },
        recurringSources: {
          w2Employers: ["Old Mill", "Pocket Schools"].map((name) => ({ name, amount: 100_000 })),
        },
      },
      lines: { "form-1040.line.1z": 145_000 },
      facts: [
        w2("Old Mill", 50_000),
        w2("Pocket Schools", 50_000, "00-0000102"),
        w2("New Mill Works", 45_000, "00-0000103"),
      ],
    };
    expect(asked(years)).toEqual(["line.wages"]);
  });

  it("asks about the old job when only the new one is in, whatever it pays", () => {
    const last = {
      form1040: { lines: { line1z: 60_000 } },
      recurringSources: { w2Employers: [{ name: "Old Mill Co", amount: 60_000 }] },
    };
    const years = (box1: number): TwoYears => ({
      last,
      facts: [w2("New Mill Works", box1)],
      lines: { "form-1040.line.1z": box1 },
    });
    expect(asked(years(90_000))).toEqual(["form.wages.old-mill"]);
    /* Both W-2s of the year are in: the old employer paid less, and nothing is missing. */
    const both = {
      ...years(61_000),
      facts: [w2("New Mill Works", 41_000), w2("Old Mill", 20_000, "00-0000102")],
    };
    expect(asked(both)).toEqual([]);
  });

  it("matches on the EIN first, then on the whole name, and on a short name never two EINs", () => {
    const last = {
      form1040: { lines: { line1z: 60_000 } },
      recurringSources: { w2Employers: [{ name: "Old Mill", amount: 60_000, ein: "00-0000101" }] },
    };
    const lines = { "form-1040.line.1z": 60_000 };
    const forms = (...facts: Array<[string, string, unknown]>) => asked({ last, lines, facts });
    expect(forms(w2("Renamed Works", 60_000))).toEqual([]);
    expect(forms(w2("Old Mill", 60_000, "00-0000102"))).toEqual([]);
    expect(forms(w2("Old Mill Paper", 60_000, "00-0000102"))).toEqual(["form.wages.old-mill"]);
    /* A new EIN from May: both forms are the one employer's, and neither is new. */
    const second = ["wages", "employer.b", w2("Old Mill", 40_000, "00-0000102")[2]] as const;
    const { checklist, questions } = check({
      last: {
        form1040: { lines: { line1z: 90_000 } },
        recurringSources: {
          w2Employers: [
            { name: "Old Mill", amount: 60_000, ein: "00-0000101" },
            { name: "Pocket Schools", amount: 30_000 },
          ],
        },
      },
      lines,
      facts: [w2("Old Mill", 20_000), [...second]],
    });
    expect(checklist.map(({ status }) => status)).toEqual(["in", "waiting"]);
    expect(questions[0]!.ask).not.toContain("new in 2025");
  });

  it("tells no amount that is more than its line, and compares none", () => {
    const years = (name: string): TwoYears => ({
      last: {
        form1040: { lines: { line2b: 1_242 } },
        recurringSources: { interestPayers: [{ name: "Tidewater Savings", amount: 78_000 }] },
      },
      lines: { "form-1040.line.2b": 1_200 },
      info: { interestPayers: [interest(name, 1_200)] },
    });
    const { questions, checklist } = check(years("Crestline"));
    expect(questions[0]!.ask).toContain("had Tidewater Savings (interest), and no 2025 form");
    expect(checklist[0]).toMatchObject({ status: "waiting", amount: null });
    expect(asked(years("Tidewater Savings"))).toEqual([]);
  });

  it("asks whether a job was the spouse's after a joint year, and a surviving spouse about none", () => {
    const years = (status: string, w2Employers: object[]): TwoYears => ({
      last: {
        form1040: {
          filingStatus: "married_filing_jointly",
          lines: { line1z: 96_000, line25d: 9_000 },
        },
        recurringSources: { w2Employers },
      },
      info: { filingStatus: status } as TwoYears["info"],
    });
    const named = [{ name: "Lakeside Dental", amount: 96_000 }];
    const [question] = check(years("single", named)).questions;
    expect(question!.ask).toMatch(/say if any of this was the other spouse's and not yours\.$/);
    expect(asked(years("single", []))).toEqual(["line.wages"]);
    expect(asked(years("qualifying_surviving_spouse", []))).toEqual([]);
    const { questions, checklist, notes } = check(years("qualifying_surviving_spouse", named));
    expect(questions).toEqual([]);
    expect(notes[0]!.text).toContain("Nor is a job of 2024: it may have been your late spouse's.");
    expect(checklist).toMatchObject([
      {
        status: "not_expected",
        why: "The 2024 return was joint, so it may have been your late spouse's job.",
      },
    ]);
  });

  it("speaks to a surviving spouse of the late spouse", () => {
    const [question] = check({
      last: {
        form1040: { filingStatus: "married_filing_jointly", lines: { line2b: 742 } },
        recurringSources: { interestPayers: [{ name: "Thistlemark Life", amount: 742 }] },
      },
      info: { filingStatus: "qualifying_surviving_spouse" },
    }).questions;
    expect(question!.ask).toMatch(/say if any of this was your late spouse's and not yours\.$/);
  });

  it("asks a parent about day care, not about a form", () => {
    const last = {
      recurringSources: { childcareProviders: [{ name: "Oak Day Camp", amount: 900 }] },
    };
    expect(check({ last }).questions[0]!.ask).toBe(
      "In 2024 you paid Oak Day Camp ($900 of child care), and nothing is here for 2025. Did you " +
        "pay them in 2025?",
    );
  });

  it("asks once about a nanny, and does not make two people of the one", () => {
    const childcareProviders = [{ name: "Hattie Brindlemoor", amount: 18_000 }];
    const last = { recurringSources: { childcareProviders, hasHouseholdEmployee: true } };
    expect(check({ last }).questions).toEqual([
      {
        ids: ["form.childcare.hattie-brindlemoor", "household.employee"],
        ask:
          "In 2024 you paid Hattie Brindlemoor ($18,000 of child care) and payroll taxes for someone " +
          "who worked in your home, such as a nanny or a housekeeper, and nothing is here for 2025. " +
          "Did you pay anyone for such work in 2025?",
      },
    ]);
  });

  it.each<[string, TwoYears]>([
    [
      "a K-1 marked final",
      {
        last: {
          entityCarryovers: { k1s: [{ entityName: "Lakeview LP", finalInPriorYear: true }] },
        },
      },
    ],
    [
      "a rollover",
      { last: { recurringSources: { retirementPayers: [{ name: "Old Plan", amount: 80_000 }] } } },
    ],
    [
      "child care once every child is 13",
      {
        last: {
          form1040: { dependents: [{ firstName: "Mia" }] },
          recurringSources: { childcareProviders: [{ name: "Oak Day Camp", amount: 900 }] },
        },
        facts: [
          ["dependents", "dependent.mia", { firstName: "Mia", lastName: "S", dob: "05/05/2011" }],
        ],
      },
    ],
    [
      "a rental that was sold",
      {
        last: { entityCarryovers: { rentals: [{ description: "Rental", address: "12 Oak St" }] } },
        facts: [["other", "business_property_sale.oak", { kind: "section_1250" }]],
      },
    ],
  ])("does not ask about %s", (_what, years) => {
    const result = check(years);
    expect(result.questions).toEqual([]);
    expect(result.checklist.map(({ status }) => status)).toEqual(["not_expected"]);
  });

  it("asks about a rental and a business that are gone in one question", () => {
    const last = {
      entityCarryovers: {
        rentals: [{ description: "Rental", address: "12 Oak St, Fresno, CA" }],
        businesses: [{ name: "Sample Tutoring" }],
      },
    };
    /* A business that sold a truck is not a business that was sold. */
    const facts: TwoYears["facts"] = [
      ["other", "business_property_sale.truck", { kind: "section_1245" }],
    ];
    const { questions } = check({ last, facts });
    expect(questions).toHaveLength(1);
    expect(questions[0]!.ids).toEqual([
      "form.rental.12-oak-street",
      "form.business.sample-tutoring",
    ]);
    expect(questions[0]!.ask).toMatch(
      /For each one, did you sell it, close it or stop getting income from it, and when\? Or is it still to be added\?$/,
    );
  });
});

describe("a page that prints no name or address", () => {
  const rental = (street?: string): [string, string, unknown] => [
    "rental",
    `rental.property.${street ?? "masked"}`,
    street ? { address: { street } } : {},
  ];

  it("counts such a rental, after the ones with an address", () => {
    const rentals = [{ description: "Rental", address: "12 Oak St" }, { description: "Rental" }];
    const last = { entityCarryovers: { rentals } };
    expect(asked({ last, facts: [rental(), rental("12 Oak Street")] })).toEqual([]);
    expect(asked({ last, facts: [rental()] })).toEqual(["form.rental.12-oak-street"]);
  });

  it("tells two oil leases apart, which have no house number", () => {
    const rentals = ["Ranger Flat Unit", "Tullis Draw Lease, Rankin, TX 79778"];
    const last = {
      entityCarryovers: {
        rentals: rentals.map((address) => ({ description: "Royalty", address })),
      },
    };
    const { questions } = check({ last, facts: [rental("Tullis Draw Lease")] });
    expect(questions.map(({ ids }) => ids)).toEqual([["form.rental.ranger-flat"]]);
    expect(questions[0]!.ask).toContain("had the property Ranger Flat Unit, and");
    expect(questions[0]!.ask).toMatch(/Did you sell it or stop getting income from it, and when\?/);
  });

  it.each([
    ["a lease and a new house are two", "Tullis Draw Lease", "12 Oak St", false],
    ["a lease and a new lease are two", "Tullis Draw Lease", "Ranger Draw Lease", false],
    ["a house and a new lease are two", "12 Oak St", "Tullis Draw Lease", false],
    ["a lease with its name cut short is one", "TULLIS DRAW LSE", "Tullis Draw Lease", true],
    ["a lease with no name here can be the one", "Tullis Draw Lease", undefined, true],
    ["a masked street can be the one", "Fresno, CA 93701", "12 Oak St", true],
    ["a kind of property is no name", "Oil & Gas Royalties", "Tullis Draw Lease", true],
    ["nor is a kind of house", "Single family residence, Fresno, CA 93701", "12 Oak St", true],
  ])("%s", (_what, address, street, isOne) => {
    const last = { entityCarryovers: { rentals: [{ description: "Property A", address }] } };
    expect(asked({ last, facts: [rental(street)] })).toHaveLength(isOne ? 0 : 1);
  });

  it("takes the reader's own words for a property with no address as no name", () => {
    const last = { entityCarryovers: { rentals: [{ description: "Duplex on Oak, unit 2" }] } };
    expect(asked({ last, facts: [rental("12 Oak St")] })).toEqual([]);
  });

  it("takes a sale for the rental that it names, or for a building before a lease", () => {
    const addresses = [
      "Tullis Draw Lease, Rankin, TX 79778",
      "12 Oak St, Fresno, CA 93701",
      "9 Elm Ave",
    ];
    const last = {
      entityCarryovers: { rentals: addresses.map((address) => ({ description: "", address })) },
    };
    const sale = (id: string, description?: string): [string, string, unknown] => [
      "other",
      `business_property_sale.${id}`,
      { kind: "section_1250", description },
    ];
    const askedAfter = (...facts: TwoYears["facts"] & object) => asked({ last, facts });
    expect(askedAfter(sale("a", "9 Elm Avenue, Fresno"))).toEqual([
      "form.rental.tullis-draw-lease",
      "form.rental.12-oak-street",
    ]);
    expect(askedAfter(sale("a", "Rental house"), sale("b", "12 Oak Street"))).toEqual([
      "form.rental.tullis-draw-lease",
    ]);
    expect(askedAfter(sale("a"), sale("b"), sale("c"))).toEqual([]);
    /* Sold in August: its rent until then is on file, and its sale explains no other rental. */
    expect(askedAfter(rental("9 Elm Ave"), sale("a", "House, 9 Elm Avenue, Fresno"))).toEqual([
      "form.rental.tullis-draw-lease",
      "form.rental.12-oak-street",
    ]);
  });

  /* Most sole proprietors have no business name: line C is blank, and line A says what they do. */
  it("matches a business with no name by its code", () => {
    const years = (code: string): TwoYears => ({
      last: {
        entityCarryovers: {
          businesses: [{ name: "", principalBusiness: "Graphic design", businessCode: "541430" }],
        },
      },
      facts: [
        [
          "self_employment",
          "business.a",
          { activity: "Freelance artist", code, grossReceipts: 9_000 },
        ],
      ],
    });
    expect(asked(years("541400"))).toEqual([]);
    expect(asked(years("722511"))).toEqual(["form.business.graphic-design"]);
  });
});
