/* Whole 2025 separate returns. Only the taxpayer's own documents belong on file. */
import { describe, expect, it } from "vitest";
import {
  ADOPTION_KEYS,
  CA_DEPENDENT_OF_ANOTHER_KEYS,
  COMMUNITY_PROPERTY_KEYS,
  COMMUNITY_PROPERTY_PAY_KEYS,
  DEPENDENT_CARE_KEYS,
  FEDERAL_RETURN_KEYS,
  SPOUSE_KEYS,
  isTradeFactKey,
  makeCommunityPropertyItemFactKey as item,
  makeAdoptionChildFactKey,
  makeArmedForcesMoveFactKey,
  makeBusinessFactKey,
  makeDisabilityBeforeMinimumRetirementAgeKey,
  makeDividendFactKey,
  makeEmployeeBusinessExpensesFactKey,
  makeInterestFactKey,
  makeRetirementDistributionFactKey,
  makeSocialSecurityFactKey,
  makeTipsFactKey,
  makeUncollectedWagesFactKey,
  makeW2FactKey,
  type CommunityPropertyItemFactValue,
} from "../../../../src/facts/index.js";
import { communityWagesInLine1a } from "../../../../src/federal/1040/communityProperty.js";
import { COMMUNITY_PROPERTY_STATES, US_STATES_AND_DC } from "../../../../src/federal/8958/lines.js";
import { evaluateScenario, pendingInputs, readyToFile } from "../../../../src/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { careaneScenario as base } from "../../../scenarios/synthetic/careane/index.js";

const question = COMMUNITY_PROPERTY_KEYS.splitsIncome;
const other = COMMUNITY_PROPERTY_KEYS.spouseOtherSharedIncome;
const domicile = COMMUNITY_PROPERTY_KEYS.domicileState;
const { taxpayer: own, spouse } = COMMUNITY_PROPERTY_PAY_KEYS;
const w2 = makeW2FactKey("clinic");
const secondW2 = makeW2FactKey("hospital");
const savings = makeInterestFactKey("bank");
const status = "decisions.scope.filing_status";
const caIncome = "decisions.scope.has_ca_source_income";
const dividends = makeDividendFactKey("fund");
const shop = makeBusinessFactKey("shop");
const policy = makeRetirementDistributionFactKey("plan", "account");
const ssa = makeSocialSecurityFactKey("ssa");
const tips = makeTipsFactKey("clinic");
const firm = makeUncollectedWagesFactKey("firm");
const sale = base.facts.find((row) => isTradeFactKey(row.key))!;
const clinic = {
  employerName: "Clinic",
  box1: 60000,
  box2: 6000,
  box3: 60000,
  box5: 60000,
  box4: 3720,
  box6: 870,
};
const child = makeAdoptionChildFactKey("kit");
const categories: Record<string, string> = {
  [child]: "dependents",
  [w2]: "wages",
  [secondW2]: "wages",
  [savings]: "investment_income",
  [dividends]: "investment_income",
  [shop]: "self_employment",
  [policy]: "retirement",
  [ssa]: "retirement",
  [tips]: "wages",
  [firm]: "wages",
};

function evaluate(changes: Record<string, unknown> = {}) {
  const answers: Record<string, unknown> = {
    [w2]: clinic,
    [CA_DEPENDENT_OF_ANOTHER_KEYS.taxpayer]: false,
    "decisions.scope.has_reportable_sales": false,
    ...changes,
  };
  const facts = base.facts.filter(
    (row) => ["identity", "filing_status"].includes(row.category) && !(row.key in answers),
  );
  const decisions = base.decisions.filter((row) => !(row.decisionKey in answers));
  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined) continue;
    if (key.startsWith("decisions.")) {
      decisions.push(
        decisionRow({
          userId: base.userId,
          taxYear: 2025,
          key,
          decision: value,
          rationale: "Synthetic",
        }),
      );
    } else {
      const category =
        categories[key] ?? base.facts.find((row) => row.key === key)?.category ?? "other";
      facts.push({
        ...base.facts[0]!,
        id: "f-" + key,
        key,
        value,
        category,
        sourceNote: "Synthetic",
      });
    }
  }
  const result = evaluateScenario({
    filing: { id: "split", taxYear: 2025 },
    facts,
    decisions,
    authEmail: null,
  });
  const pending = pendingInputs(result);
  const field = (id: string) =>
    result.forms.get(id.split(".")[0]!)?.fields.find((field) => field.fieldId === id)?.result;
  const line = (number: string) => field("form-1040.line." + number);
  const files = (id: string) => result.forms.get(id)?.mustFile;
  return {
    pending: pending.pendingFacts,
    ready: readyToFile(pending),
    line,
    field,
    files,
    info: result.filingInfo,
  };
}

function pay(
  owner: "taxpayer" | "spouse",
  amount: number,
  federalWithholding: number,
): CommunityPropertyItemFactValue {
  return {
    line: "wages",
    description: owner + " wages",
    owner,
    amount,
    federalWithholding,
    basis: "community",
  };
}
const both = { [own]: pay("taxpayer", 60000, 6000), [spouse]: pay("spouse", 120000, 15000) };
const shared = { [question]: true, [domicile]: "TX", ...both, [other]: false };
const amount = (value: number) => expect.objectContaining({ ok: true, value });
function expectWait(run: ReturnType<typeof evaluate>) {
  expect(run.ready).toBe(false);
  for (const id of ["1a", "1z", "11a", "24", "25a", "25d", "33", "34", "37"]) {
    expect(run.line(id), "1040 line " + id).toMatchObject({ ok: false });
  }
}

describe("Form 8958 asks about shared income independently of California filing", () => {
  it.each(["TX", "CA", "Texas", "??"])("asks once at a home address in %s", (state) => {
    const run = evaluate({ "identity.address.state": state });
    expect(run.pending).toEqual([question]);
    expect(run.ready).toBe(false);
  });
  it.each([undefined, false])(
    "asks after a no on Form 540 with California income answered %s",
    (answer) => {
      expect(evaluate({ [caIncome]: answer }).pending).toEqual([question]);
    },
  );
  it("asks even when itemized pay is already on file with interest", () => {
    const run = evaluate({
      [domicile]: "TX",
      ...both,
      [savings]: { payerName: "Bank", box1: 1200 },
    });
    expect(run.pending).toEqual([question]);
    expect(run.ready).toBe(false);
  });
  it("uses the employee's address, never the employment state in box 15", () => {
    const florida = { "identity.address.state": "FL" };
    const employer = { employerName: "Clinic", box1: 60000, box2: 6000, box15: "CA" };
    expect(evaluate({ ...florida, [w2]: employer }).pending).not.toContain(question);
  });
  it("box f can be the only sign that pay might be shared", () => {
    expect(
      evaluate({
        "identity.address.state": "FL",
        [w2]: { ...clinic, employee: { address: { state: "TX" } } },
      }).pending,
    ).toContain(question);
  });
  it("a yes needs a domicile, both pays and the spouse's other income before settling", () => {
    const run = evaluate({ [question]: true });
    expect(run.pending.sort()).toEqual([domicile, own, spouse, other].sort());
    expectWait(run);
  });
  it("both wage items alone cannot rule out the spouse's other shared income", () => {
    for (const answer of [undefined, true]) {
      const run = evaluate({ ...shared, [other]: answer });
      expect(run.pending).toEqual([other]);
      expect(run.ready).toBe(false);
    }
    const run = evaluate(shared);
    expect(run.ready).toBe(true);
    expect(run.line("1a")).toEqual(amount(90000));
    expect(run.line("25a")).toEqual(amount(10500));
    expect(run.line("24")).toEqual(amount(11255));
    expect(run.line("37")).toEqual(amount(755));
  });
  it("asks about household pay missing from the items", () => {
    const facts = { ...shared, [FEDERAL_RETURN_KEYS.householdEmployeeWages]: 3000 };
    const run = evaluate(facts);
    expect(run.pending).toEqual([own]);
    expectWait(run);
    const fixed = evaluate({ ...facts, [item("household")]: pay("taxpayer", 3000, 0) });
    expect(fixed.line("1a")).toEqual(amount(88500));
    expect(fixed.line("1b")).toEqual(amount(3000));
    expect(fixed.line("24")).toEqual(amount(11585));
  });
  it.each([undefined, 55000, 65000])("waits when the W-2 has %s instead of 60000", (box1) => {
    const run = evaluate({
      ...shared,
      [w2]: box1 === undefined ? undefined : { employerName: "Clinic", box1, box2: 6000 },
    });
    expect(run.pending).toEqual([own]);
    expectWait(run);
  });
});

const retirement = {
  payerName: "Plan",
  box1: 3000,
  box2a: 3000,
  box7: "3",
  box7IraSepSimple: false,
};
const disability = {
  [policy]: retirement,
  [makeDisabilityBeforeMinimumRetirementAgeKey("plan", "account")]: true,
};
const extra = item("additional");
const benefit = { payerName: "SSA", box3: 20000, box4: 0, box5: 20000 };
const statement = (
  line: CommunityPropertyItemFactValue["line"],
  amount: number,
): CommunityPropertyItemFactValue => ({
  description: "Own " + line,
  owner: "taxpayer",
  line,
  amount,
  basis: "separate",
});
const gap = (reason: RegExp) =>
  expect.objectContaining({ unsupported: true, reason: expect.stringMatching(reason) });

describe("Pay on all wage lines counts once", () => {
  it.each([
    [
      "1c",
      {
        [tips]: {
          employerName: "Clinic",
          employerEin: "00-0000001",
          tipsReceived: 3000,
          tipsReported: 0,
        },
      },
    ],
    ["1d", { [FEDERAL_RETURN_KEYS.medicaidWaiverPayments]: 3000 }],
    [
      "1g",
      {
        [firm]: {
          firmName: "Firm",
          firmTin: "00-0000002",
          reasonCode: "G",
          received1099: false,
          wages: 3000,
        },
      },
    ],
    ["1h_amount", disability],
    ["1h_amount", { [w2]: { ...clinic, box12: [{ code: "D", amount: 34000 }] } }],
    [
      "1h_amount",
      {
        [makeArmedForcesMoveFactKey("base")]: {
          description: "Orders",
          certifiesRequirements: true,
          householdGoods: 1000,
          travel: {},
          governmentReimbursements: 4000,
        },
      },
    ],
    ["1h_amount", { [policy]: { ...retirement, box7: "8" } }],
  ] as const)("asks about an omitted %s item and accepts the matching amount", (line, values) => {
    const missing = evaluate({ ...shared, ...values });
    expect(missing.pending).toContain(own);
    expectWait(missing);
    const run = evaluate({ ...shared, ...values, [extra]: pay("taxpayer", 3000, 0) });
    expect(run.line("1a")).toEqual(amount(88500));
    expect(run.line(line)).toEqual(amount(3000));
    expect(run.line("1z")).toEqual(amount(91500));
    expect(communityWagesInLine1a(run.info)).toBe(28500);
  });
  it("includes a Form 2106 excess in 1a when matching pay", () => {
    const key = makeEmployeeBusinessExpensesFactKey("official");
    const expenses = {
      owner: "taxpayer",
      occupation: "Official",
      qualification: "fee_basis_official",
      otherExpenses: 500,
      reimbursements: { otherThanMeals: 700 },
    };
    const run = evaluate({ ...shared, [extra]: pay("taxpayer", 200, 0), [key]: expenses });
    expect(run.pending).not.toContain(extra);
    expect(run.line("1a")).toEqual(amount(90100));
    expect(communityWagesInLine1a(run.info)).toBe(29900);
    expect(evaluate({ ...shared, [key]: expenses }).pending).toContain(own);
  });
  it("stops by name rather than counting 1099-R tax on both 25a and 25b or asking for another W-2", () => {
    const run = evaluate({
      ...shared,
      ...disability,
      [policy]: { ...retirement, box4: 300 },
      [extra]: pay("taxpayer", 3000, 300),
    });
    expect(run.pending).not.toContain(extra);
    expect(run.pending).not.toContain(own);
    expect(run.line("1h_amount")).toEqual(amount(3000));
    expect(run.line("25a")).toEqual(gap(/1099-R/));
    for (const id of ["25d", "33", "34", "37"]) expect(run.line(id)).toMatchObject({ ok: false });
  });
  it("points back to each existing pay item that could be missing withholding", () => {
    const half = { employerName: "Clinic", box1: 30000, box2: 3000 };
    const two = {
      ...shared,
      [w2]: half,
      [secondW2]: { ...half, employerName: "Hospital" },
      [own]: pay("taxpayer", 30000, 3000),
      [extra]: { ...pay("taxpayer", 30000, 0), federalWithholding: undefined },
    };
    const missing = evaluate(two);
    expect(missing.pending).toContain(extra);
    expect(missing.line("25d")).toMatchObject({ ok: false });
    expect(missing.line("33")).toMatchObject({ ok: false });
    const corrected = evaluate({ ...two, [extra]: pay("taxpayer", 30000, 3000) });
    expect(corrected.ready).toBe(true);
    expect(corrected.line("25d")).toEqual(amount(10500));
  });
  it("asks for withholding on a custom pay item without suggesting a new item", () => {
    const run = evaluate({ ...shared, [own]: undefined, [extra]: pay("taxpayer", 60000, 0) });
    expect(run.pending).toEqual([extra]);
    expect(run.line("33")).toMatchObject({ ok: false });
  });
  it("requires the spouse's withholding and asks when an own W-2 tax amount is omitted", () => {
    const unstated = evaluate({
      ...shared,
      [spouse]: { ...both[spouse], federalWithholding: undefined },
    });
    expect(unstated.pending).toContain(spouse);
    expect(unstated.line("25d")).toMatchObject({ ok: false });
    const none = evaluate({
      ...shared,
      [own]: pay("taxpayer", 60000, 0),
      [spouse]: pay("spouse", 120000, 0),
    });
    expect(none.pending).toContain(own);
    expect(none.line("33")).toMatchObject({ ok: false });
  });
});

describe("Lines other than pay need matching own items before accepting the papers", () => {
  it("names both amounts for an unstated item and keeps the document within one dollar", () => {
    const facts = { ...shared, [savings]: { payerName: "Bank", box1: 1200 } };
    const run = evaluate(facts);
    expect(run.line("2b")).toEqual(gap(/\$0.*\$1,200|\$1,200.*\$0/));
    expect(run.line("24")).toMatchObject({ ok: false });
    for (const value of [1199, 1201])
      expect(evaluate({ ...facts, [extra]: statement("interest", value) }).line("2b")).toEqual(
        amount(1200),
      );
    expect(evaluate({ ...facts, [extra]: statement("interest", 1202) }).line("2b")).toEqual(
      gap(/1,202/),
    );
  });
  it("requires the withheld tax too, even on a separate pension, but never an IRA distribution item", () => {
    const papers = { ...shared, [policy]: { ...retirement, box7: "7", box4: 400 } };
    expect(evaluate(papers).line("5b")).toEqual(gap(/3,000/));
    const pension = statement("pension", 3000);
    expect(evaluate({ ...papers, [extra]: pension }).line("25b")).toEqual(gap(/400/));
    const fixed = evaluate({ ...papers, [extra]: { ...pension, federalWithholding: 400 } });
    expect(fixed.line("25d")).toEqual(amount(10900));
    const ira = { ...shared, [policy]: { ...retirement, box7: "7", box7IraSepSimple: true } };
    expect(evaluate(ira).line("4b")).toEqual(amount(3000));
    expect(evaluate({ ...ira, [extra]: { ...pension, kind: "ira" } }).line("24")).toEqual(
      evaluate(ira).line("24"),
    );
  });
  it("the IRA stays on 4b while its withholding needs a 25b item", () => {
    const ira = { ...retirement, box7: "7", box7IraSepSimple: true };
    expect(evaluate({ ...shared, [policy]: ira }).line("4b")).toEqual(amount(3000));
    const papers = { ...shared, [policy]: { ...ira, box4: 400 } };
    expect(evaluate(papers).line("25b")).toEqual(gap(/400/));
    const run = evaluate({
      ...papers,
      [extra]: { ...statement("pension", 3000), kind: "ira", federalWithholding: 400 },
    });
    expect(run.line("4b")).toEqual(amount(3000));
    expect(run.line("25b")).toEqual(amount(400));
    expect(run.line("25d")).toEqual(amount(10900));
  });
  it("a stop on gross Social Security reaches taxable benefits and tax", () => {
    const papers = { ...shared, [ssa]: benefit, [SPOUSE_KEYS.livedApartAllYear]: false };
    const run = evaluate(papers);
    expect(run.line("6a")).toEqual(gap(/20,000/));
    for (const id of ["6b", "11a", "24"]) expect(run.line(id)).toMatchObject({ ok: false });
    expect(
      evaluate({
        ...papers,
        [extra]: { ...statement("other", 20000), kind: "social_security" },
      }).line("6b"),
    ).toEqual(amount(17000));
  });
  it("matches the whole loss on Schedule D before the $1,500 limit", () => {
    const facts = {
      ...shared,
      [sale.key]: { ...(sale.value as object), proceeds: 5000 },
      "decisions.scope.has_reportable_sales": true,
    };
    expect(evaluate(facts).line("7a")).toEqual(gap(/5,000/));
    expect(
      evaluate({ ...facts, [extra]: statement("capital_gain_or_loss", -5000) }).line("7a"),
    ).toEqual(amount(-1500));
  });
  it("stops itemized deductions by name", () => {
    const run = evaluate({ ...shared, "decisions.itemize_vs_standard": "itemized" });
    expect(run.line("12e")).toEqual(gap(/itemized|Schedule A/i));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it.each([
    [120000, 5576, 20399],
    [600000, 0, 93531],
  ])("checks the business before computing QBI with spouse pay %i", (wages, qbi, tax) => {
    const business = {
      activity: "Repairs",
      grossReceipts: 30000,
      sellsGoods: false,
      materiallyParticipated: true,
      specifiedService: false,
      w2WagesPaid: 0,
      qualifiedPropertyUbia: 0,
    };
    const facts = { ...shared, [spouse]: pay("spouse", wages, 15000), [shop]: business };
    const stated = statement("self_employment_income", 30000);
    const run = evaluate({ ...facts, [extra]: stated });
    expect(run.line("13a")).toEqual(amount(qbi));
    expect(run.line("24")).toEqual(amount(tax));
    expect(run.files(qbi ? "form-8995" : "form-8995-a")).toMatchObject({ value: true });
    for (const value of [undefined, { ...stated, basis: "community" }]) {
      const unsupported = evaluate({ ...facts, [extra]: value });
      expect(unsupported.line("8")).toEqual(gap(/8958/));
      expect(unsupported.line("13a")).toMatchObject({ ok: false });
      expect(unsupported.line("24")).toMatchObject({ ok: false });
    }
  });
});

describe("Benefits figured only after allocating the W-2", () => {
  const care = (expenses: number) => ({
    [w2]: { ...clinic, box10: 5000 },
    [DEPENDENT_CARE_KEYS.expensesIncurred]: expenses,
    [DEPENDENT_CARE_KEYS.planExclusionLimit]: 5000,
    [DEPENDENT_CARE_KEYS.marriedSeparatelyTreatedAsUnmarried]: true,
    [DEPENDENT_CARE_KEYS.benefitsForfeited]: 0,
    [DEPENDENT_CARE_KEYS.benefitsGracePeriodCarryover]: 0,
  });
  const adoption = {
    [w2]: { ...clinic, box12: [{ code: "T", amount: 19280 }] },
    [child]: { firstName: "Kit", lastName: "Test", birthYear: 2022, finalYear: 2025 },
    [ADOPTION_KEYS.creditCarryforward]: 0,
    [ADOPTION_KEYS.marriedSeparatelyTreatedAsUnmarried]: true,
  };
  it.each([care(5000), { ...adoption, [w2]: { ...clinic, box12: [{ code: "T", amount: 5000 }] } }])(
    "keeps the return when the benefit is fully excluded",
    (facts) => {
      const run = evaluate({ ...shared, ...facts, [SPOUSE_KEYS.livedApartLastSixMonths]: true });
      expect(run.line("1z")).toEqual(amount(90000));
      expect(run.line("24")).toEqual(amount(11255));
    },
  );
  it.each([
    ["1e", care(3000)],
    ["1f", adoption],
  ] as const)("never silently leaves taxable line %s undivided", (line, facts) => {
    const answers = { ...facts, [SPOUSE_KEYS.livedApartLastSixMonths]: true };
    const run = evaluate({ ...shared, ...answers });
    expect(run.line(line)).toEqual(amount(2000));
    expect(run.line("1z")).toEqual(gap(new RegExp(line)));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
});

describe("Who answers and what each spouse reports", () => {
  it.each([...US_STATES_AND_DC].filter((state) => !COMMUNITY_PROPERTY_STATES.has(state)))(
    "no question in %s with no other sign",
    (state) => {
      const run = evaluate({
        "identity.address.state": state,
        [w2]: { ...clinic, employee: { address: { state } } },
      });
      expect(run.pending).not.toContain(question);
    },
  );
  it.each(["married_filing_jointly", "qualifying_surviving_spouse", "single", "head_of_household"])(
    "no new question on a %s return",
    (answer) => {
      expect(evaluate({ [status]: answer }).pending).not.toContain(question);
    },
  );
  it("uses the stated domicile first, accepts an explicit filing decision, and never assumes unsure means no", () => {
    expect(evaluate({ [domicile]: "FL" }).pending).not.toContain(question);
    expect(evaluate({ [domicile]: "tx", "identity.address.state": "FL" }).pending).toContain(
      question,
    );
    expect(evaluate({ [question]: "not sure" }).pending).toContain(question);
    expect(evaluate({ "decisions.scope.must_file_8958": false }).pending).not.toContain(question);
    expect(
      evaluate({ ...shared, "decisions.scope.must_file_8958": false }).files("form-8958"),
    ).toMatchObject({ value: false });
  });
  it.each(["TX", "CA"])("accepts a no, including the apart exception in %s", (state) => {
    for (const apart of [false, true]) {
      const run = evaluate({
        "identity.address.state": state,
        [question]: false,
        [SPOUSE_KEYS.livedApartAllYear]: apart,
        [SPOUSE_KEYS.livedApartLastSixMonths]: apart,
      });
      expect(run.files("form-8958")).toMatchObject({ value: false });
      expect(run.line("1a")).toEqual(amount(60000));
      expect(run.line("24")).toEqual(amount(5075));
      expect(run.line("35a")).toEqual(amount(925));
      expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    }
  });
  it("a no keeps old pay items off the return", () => {
    const run = evaluate({ ...shared, [question]: false });
    expect(run.files("form-8958")).toMatchObject({ value: false });
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("24")).toEqual(amount(5075));
  });
  it.each([
    [120000, 15000, 90000, 10500, 11255, -755],
    [60000, 6000, 60000, 6000, 5075, 925],
    [0, 0, 30000, 3000, 1475, 1525],
  ])("shares %i of spouse pay in either state", (wages, tax, wageLine, credit, total, refund) => {
    for (const state of ["TX", "CA"]) {
      const california = state === "CA";
      const run = evaluate({
        ...shared,
        [domicile]: state,
        "identity.address.state": state,
        [spouse]: pay("spouse", wages, tax),
        [w2]: california ? { ...clinic, box15: "CA", box16: 60000, box17: 2000 } : clinic,
        "decisions.scope.ca_residency": california ? "full_year" : "non_resident",
        "decisions.scope.must_file_ca_540": california,
      });
      expect(run.line("1a")).toEqual(amount(wageLine));
      expect(run.line("25a")).toEqual(amount(credit));
      expect(run.line("24")).toEqual(amount(total));
      expect(run.line(refund > 0 ? "35a" : "37")).toEqual(amount(Math.abs(refund)));
      if (california)
        expect(run.field("form-540.line.71_ca_income_tax_withheld")).toEqual(
          gap(/divide the California tax/),
        );
      else expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    }
  });
  it("can take only column B with no own pay", () => {
    const run = evaluate({ ...shared, [own]: undefined, [w2]: undefined });
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("25a")).toEqual(amount(7500));
    expect(run.line("24")).toEqual(amount(5075));
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
  });
  const spouseInterest = {
    description: "Bank",
    line: "interest",
    basis: "community",
    owner: "spouse",
  };
  it.each([undefined, "unknown", null])(
    "asks only for the incomplete spouse interest item when its amount is %s",
    (value) => {
      const row = value === undefined ? spouseInterest : { ...spouseInterest, amount: value };
      const run = evaluate({ ...shared, [other]: true, [extra]: row });
      expect(run.pending).toEqual([extra]);
      expectWait(run);
    },
  );
  it.each([undefined, "bank_interest"])(
    "asks for the existing spouse item when its Form 8958 line is %s",
    (line) => {
      const row = { description: "Bank", owner: "spouse", amount: 40000, basis: "community" };
      const run = evaluate({ ...shared, [other]: true, [extra]: line ? { ...row, line } : row });
      expect(run.pending).toEqual([extra]);
      expectWait(run);
    },
  );
  it("accepts an explicit zero for spouse interest", () => {
    const run = evaluate({ ...shared, [other]: true, [extra]: { ...spouseInterest, amount: 0 } });
    expect(run.ready).toBe(true);
    expect(run.line("24")).toEqual(amount(11255));
    expect(run.line("37")).toEqual(amount(755));
  });
  it("a spouse interest item answers the other-income question and stops the affected line", () => {
    const run = evaluate({
      ...shared,
      [other]: true,
      [extra]: { ...spouseInterest, amount: 40000 },
    });
    expect(run.pending).not.toContain(other);
    expect(run.pending).not.toContain(extra);
    expect(run.field("form-8958.0.line.2_interest_income_each_payer_row_1_col_b")).toEqual(
      amount(20000),
    );
    expect(run.line("2b")).toEqual(gap(/20,000/));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("follows FTB Pub. 1031 example 1, with a named stop instead in Texas", () => {
    const papers = {
      ...shared,
      [w2]: { employerName: "Clinic", box1: 15000, box2: 1500 },
      [own]: pay("taxpayer", 15000, 1500),
      [spouse]: pay("spouse", 30000, 3000),
      [dividends]: { payerName: "Fund", box1a: 5000 },
      [extra]: { ...statement("dividends", 5000), basis: "separate_property" },
    };
    const ca = evaluate({ ...papers, [domicile]: "CA" });
    expect(ca.line("11a")).toEqual(amount(27500));
    expect(ca.line("24")).toEqual(amount(1178));
    expect(evaluate(papers).line("3b")).toEqual(gap(/2,500/));
  });
  it("without shared earnings, living apart does not make Texas dividends separate", () => {
    const run = evaluate({
      ...shared,
      [SPOUSE_KEYS.livedApartAllYear]: true,
      [own]: undefined,
      [w2]: undefined,
      [spouse]: pay("spouse", 0, 0),
      [dividends]: { payerName: "Fund", box1a: 4000 },
      [extra]: { ...statement("dividends", 4000), basis: "separate_property" },
    });
    expect(run.line("3b")).toEqual(gap(/2,000/));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  const pensionShare = {
    ...statement("pension", 40000),
    basis: "part_community",
    owner: "spouse",
  };
  it.each([
    { communityAmount: null },
    { communityMonths: null, participationMonths: 24 },
    { communityMonths: 12, participationMonths: "unknown" },
  ])("keeps an incomplete pension share pending with %j", (parts) => {
    const run = evaluate({ ...shared, [other]: true, [extra]: { ...pensionShare, ...parts } });
    expect(run.pending).toEqual([extra]);
    expect(run.ready).toBe(false);
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("keeps an incomplete pension share pending even for spouses living apart", () => {
    const run = evaluate({
      ...shared,
      [COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules]: true,
      [extra]: { ...pensionShare, communityAmount: null },
    });
    expect(run.pending).toEqual([extra]);
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("keeps an incomplete pension share pending even with a matching Form 1099-R", () => {
    const run = evaluate({
      ...shared,
      [policy]: { ...retirement, box1: 40000, box2a: 40000, box7: "7" },
      [extra]: { ...pensionShare, owner: "taxpayer", communityAmount: null },
    });
    expect(run.pending).toEqual([extra]);
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("distinguishes zero from half the spouse's pension earned in the community", () => {
    // IRS Pub. 555 (2025), civil service example (in-idaho-…::b13): $40,000 × 12/24 × 1/2.
    const facts = { ...shared, [other]: true };
    const zero = evaluate({ ...facts, [extra]: { ...pensionShare, communityAmount: 0 } });
    expect(zero.ready).toBe(true);
    expect(zero.line("24")).toEqual(amount(11255));
    const half = { ...pensionShare, communityMonths: 12, participationMonths: 24 };
    const run = evaluate({ ...facts, [extra]: half });
    expect(run.pending).not.toContain(extra);
    expect(run.field("form-8958.0.line.7_pension_income_row_1_col_b")).toEqual(amount(10000));
    expect(run.line("5b")).toEqual(gap(/10,000/));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("does not require a participation period for an owner-only IRA", () => {
    const ira = { ...pensionShare, kind: "ira", communityAmount: null };
    const run = evaluate({ ...shared, [extra]: ira });
    expect(run.pending).not.toContain(extra);
    expect(run.line("24")).toEqual(amount(11255));
  });
  const partPay = { ...both[spouse], basis: "part_community" };
  it.each([
    ["amount", { communityAmount: null }],
    ["amount", { communityAmount: "unknown" }],
    ["community months", { communityMonths: null, participationMonths: 12 }],
    ["community months", { communityMonths: "unknown", participationMonths: 12 }],
    ["participation months", { communityMonths: 6, participationMonths: null }],
    ["participation months", { communityMonths: 6, participationMonths: "unknown" }],
  ] as const)("asks for the spouse pay item with invalid %s %j", (_component, parts) => {
    const run = evaluate({ ...shared, [spouse]: { ...partPay, ...parts } });
    expect(run.pending).toEqual([spouse]);
    expectWait(run);
  });
  it.each([
    [{ communityAmount: 0 }, 30000, 3000, 1475],
    [{ communityMonths: 0, participationMonths: 12 }, 30000, 3000, 1475],
    [
      { communityAmount: 60000, communityMonths: null, participationMonths: null },
      60000,
      6750,
      5075,
    ],
    [{ communityMonths: 6, participationMonths: 12 }, 60000, 6750, 5075],
  ] as const)("uses only the stated share of spouse pay with %j", (parts, wages, credit, tax) => {
    const run = evaluate({ ...shared, [spouse]: { ...partPay, ...parts } });
    expect(run.ready).toBe(true);
    expect(run.line("1a")).toEqual(amount(wages));
    expect(run.line("25a")).toEqual(amount(credit));
    expect(run.line("24")).toEqual(amount(tax));
  });
  it("ignores unused part amounts when the apart rules assign pay to the earner", () => {
    const run = evaluate({
      ...shared,
      [COMMUNITY_PROPERTY_KEYS.spousesLivingApartRules]: true,
      [spouse]: { ...partPay, communityAmount: null },
    });
    expect(run.pending).not.toContain(spouse);
    expect(run.line("1a")).toEqual(amount(60000));
    expect(run.line("24")).toEqual(amount(5075));
  });
  it("FTB Pub. 1031 example 2 keeps post-separation income separate", () => {
    const run = evaluate({
      ...shared,
      [domicile]: "CA",
      [own]: { ...pay("taxpayer", 60000, 6000), basis: "part_community", communityAmount: 30000 },
      [spouse]: { ...pay("spouse", 10000, 1000), basis: "separate" },
    });
    expect(run.line("1a")).toEqual(amount(45000));
    expect(run.line("25a")).toEqual(amount(4500));
    expect(run.line("24")).toEqual(amount(3275));
  });
});

describe("The same 50-cent-per-item check works in both directions after a yes", () => {
  it.each([-0.5, 0.5])("accepts a difference of %s for pay and withholding", (offset) => {
    const run = evaluate({
      ...shared,
      [w2]: { ...clinic, box1: 60000 + offset, box2: 6000 + offset },
    });
    expect(run.ready, JSON.stringify(run.pending)).toBe(true);
    expect(run.line("1a")).toEqual(amount(90000));
    expect(run.line("25a")).toEqual(amount(10500));
    expect(run.line("24")).toEqual(amount(11255));
  });
  it.each([-0.51, 0.51])("asks again outside the allowance at %s", (offset) => {
    const short = evaluate({ ...shared, [w2]: { ...clinic, box1: 60000 + offset } });
    expect(short.pending).toEqual([own]);
    expectWait(short);
    const withholding = evaluate({ ...shared, [w2]: { ...clinic, box2: 6000 + offset } });
    expect(withholding.pending).toEqual([own]);
    for (const id of ["25a", "25d", "33", "34", "37"])
      expect(withholding.line(id)).toMatchObject({ ok: false });
  });
  it("keeps a named stop when the split would force line 1a below zero", () => {
    const run = evaluate({
      ...shared,
      [w2]: undefined,
      [FEDERAL_RETURN_KEYS.householdEmployeeWages]: 3000,
      [own]: pay("taxpayer", 3000, 0),
      [spouse]: pay("spouse", 0, 0),
    });
    expect(run.pending).not.toContain(own);
    expect(run.line("1a")).toEqual(gap(/negative/));
    expect(run.line("24")).toMatchObject({ ok: false });
  });
  it("does not invent a missing name or another person's pay", () => {
    const run = evaluate({ ...shared, [SPOUSE_KEYS.firstName]: undefined, [spouse]: undefined });
    expect(run.pending).toEqual(expect.arrayContaining([spouse, SPOUSE_KEYS.firstName]));
    expect(new Set(run.pending).size).toBe(run.pending.length);
    expectWait(run);
  });
});
