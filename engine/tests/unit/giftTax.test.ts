import { describe, expect, it } from "vitest";
import { checkGifts, giftInput, type GiftInput } from "../../src/index.js";

type Gift = GiftInput["gifts"][number];
const giver = {
  status: "US",
  prior529: [],
  history: [],
  trumpTax: false,
  otherReturn: false,
} as const;
const one: GiftInput = {
  year: 2026,
  household: "single",
  giver: { ...giver, prior529: [], history: [] },
  gifts: [],
};
const two: GiftInput = { ...one, household: "married", partner: one.giver };
const cash = (amount: number, to = "Ben", rest: Partial<Gift> = {}): Gift => ({
  amount,
  to: [to],
  kind: "cash",
  date: "2026-08-01",
  owner: "giver",
  ...rest,
});
const community = (amount: number, to = "Ben", kind: Gift["kind"] = "cash") =>
  cash(amount, to, { owner: "community", kind });
const trump = (to: string) =>
  cash(5000, to, { kind: "Trump account", birthYear: 2016, cashContribution: true });
const qtp = cash(95000, "Ben", { kind: "529" });
const church = cash(2500, "church", { kind: "charity" });
const school = cash(25000, "university", { kind: "charity" });
const small = cash(12000, "Cleo");
const fifth = { year: 2025, child: "Ben", elected: 95000, filed: true };
const running: GiftInput = { ...one, giver: { ...one.giver, prior529: [fifth] } };
const example = (gifts: Gift[], house = one) => checkGifts({ ...house, gifts });
const first = (...gifts: Gift[]) => example(gifts).answers[0]!;
const due = (gifts: Gift[], house = one) =>
  example(gifts, house).answers.map((answer) => answer.required);

describe("Form 709 filing, without electing gift splitting", () => {
  it("1 and 4: takes each owner's half first, including jointly held property", () => {
    expect(
      due(
        [
          community(38000),
          community(38000, "Cleo"),
          { ...community(30000, "Ben", "tuition"), direct: true },
          { ...community(9000, "Ben", "medical"), direct: true, reimbursed: 0 },
        ],
        two,
      ),
    ).toEqual([false, false]);
    for (const owner of ["joint", "community"] as const) {
      expect(due([cash(38000, "Ben", { owner })], two)).toEqual([false, false]);
      const answers = example([cash(70000, "Ben", { owner })], two).answers;
      expect(
        answers.map((answer) => [answer.required, answer.rows[0]?.amount, answer.maySplit]),
      ).toEqual([
        [true, 35000, false],
        [true, 35000, false],
      ]);
    }
  });
  it("2, 3 and 3b: lists both charities only when something else triggers filing", () => {
    expect(first(cash(50000))).toMatchObject({ required: true, dueDate: "2027-04-15" });
    expect(
      first(cash(50000), small, church, school).rows.map((review) => [review.to, review.exclusion]),
    ).toEqual([
      ["Ben", 19000],
      ["church", 2500],
      ["university", 19000],
    ]);
    expect(first(school, small)).toMatchObject({ required: false, rows: [] });
  });
  it("5a–c and 11e: only suggests splitting for separate gifts", () => {
    for (const gifts of [
      [cash(60000, "Cleo"), cash(5000, "friend")],
      [cash(30000, "Cleo")],
      [{ ...qtp, amount: 190000 }],
      [cash(50000, "Gus")],
    ]) {
      const answers = example(gifts, two).answers;
      expect(answers.map((answer) => [answer.required, answer.maySplit])).toEqual([
        [true, true],
        [false, false],
      ]);
    }
  });
  it("6–8, 10 and 11a–d: filing precedes spreading, credit and GST calculations", () => {
    for (const gifts of [
      [qtp, cash(6000)],
      [{ ...qtp, amount: 120000 }],
      [cash(119000)],
      [cash(50000, "Gus")],
      [cash(12000, "Gus"), cash(20000, "Gus")],
      [cash(95000, "Gus", { kind: "529" })],
    ])
      expect(due(gifts)).toEqual([true]);
    for (const amount of [95000, 190000])
      expect(due([community(amount, "Ben", "529")], two)).toEqual([true, true]);
    expect(due([cash(19000, "Gus")])).toEqual([false]);
  });
  it("9a–d: a filed fifth uses Ben's exclusion and still appears on a return for Alex", () => {
    expect(due([], running)).toEqual([false]);
    expect(example([cash(20000, "Alex")], running).answers[0]?.rows).toContainEqual(
      expect.objectContaining({ to: "Ben", amount: 19000, date: "2026" }),
    );
    for (const gift of [cash(5000), trump("Ben")]) expect(due([gift], running)).toEqual([true]);
    const bad = { ...one, giver: { ...one.giver, prior529: [{ ...fifth, filed: false }] } };
    expect(example([], bad).answers[0]?.stops.join()).toMatch(/2025/);
    expect(due([cash(1000)], bad)).toEqual([null]);
  });
  it("12–13: one failed condition affects all of a giver's Trump accounts, not the other spouse", () => {
    const gifts = [trump("A"), trump("B"), trump("C")];
    expect(
      due(
        gifts.slice(0, 2).map((gift) => ({ ...gift, owner: "community" })),
        two,
      ),
    ).toEqual([false, false]);
    expect(due([...gifts, cash(13000, "C")])).toEqual([false]);
    expect(first(...gifts, cash(14500, "C")).rows.map((review) => review.exclusion)).toEqual([
      0, 0, 0, 14500,
    ]);
    expect(first(cash(50000), trump("Cleo")).rows[1]?.exclusion).toBe(0);
    for (const flag of ["otherReturn", "trumpTax"])
      expect(due(gifts, { ...one, giver: { ...one.giver, [flag]: true } })).toEqual([true]);
    expect(due([trump("Cleo"), cash(50000, "Ben", { owner: "partner" })], two)).toEqual([
      false,
      true,
    ]);
  });
  it("14a–d: names limits while keeping known filing answers", () => {
    expect(first(cash(20000, "Ben", { kind: "trust" })).stops.join()).toMatch(/trust/);
    const spouse = cash(250000, "Pat", { kind: "spouse", marriedThen: true, citizen: false });
    expect(example([spouse], two).answers[0]).toMatchObject({
      required: true,
      stops: [expect.stringMatching(/citizen/)],
    });
    expect(first(cash(1129000)).required).toBe(true);
    expect(
      example([cash(50000, "Ben", { date: "2025-02-02" })], { ...one, year: 2025 }).answers[0],
    ).toMatchObject({
      required: true,
      dueDate: "2026-04-15",
      stops: [expect.stringContaining("2025")],
    });
  });
});

it("uses each recipient, the wedding date, and the deposit year for ordinary checks", () => {
  expect(due([cash(38000, "Ben", { to: ["Ben", "Pat"] })])).toEqual([false]);
  expect(
    due([cash(50000, "Pat", { kind: "spouse", marriedThen: false })], {
      ...two,
      household: "changed",
    }),
  ).toEqual([true, false]);
  const check = cash(19000, "Ben", { kind: "check", date: "2025-12-29", deposited: "2026-01-02" });
  expect(due([check, cash(19000)])).toEqual([true]);
  expect(due([check], { ...one, year: 2025 })).toEqual([false]);
  expect(first({ ...check, deposited: undefined }).required).toBeNull();
});
it("checks spouse citizenship only if it can matter, by year and in total", () => {
  const gift = cash(194000, "Pat", { kind: "spouse", marriedThen: true });
  expect(due([gift], two)).toEqual([false, false]);
  expect(due([gift, { ...gift, amount: 1 }], two)).toEqual([null, false]);
  expect(due([{ ...gift, citizen: true, amount: 900000 }], two)).toEqual([false, false]);
  expect(due([{ ...gift, citizen: false, date: "2025-08-01" }], { ...two, year: 2025 })).toEqual([
    true,
    false,
  ]);
});
it("keeps cents and only excludes actual direct, unreimbursed payments", () => {
  const med = cash(30000, "Ben", {
    kind: "medical",
    direct: true,
    reimbursed: 19000,
    reimbursedOn: "2026-10-01",
  });
  expect(first(med).required).toBe(false);
  expect(first(med, cash(0.01)).required).toBe(true);
  expect(first({ ...med, direct: false }).required).toBe(true);
  expect(first({ ...med, reimbursed: undefined }).required).toBeNull();
  expect(first(cash(19001, "Ben", { kind: "tuition", direct: false })).required).toBe(true);
  for (const kind of [
    "political",
    "501(c)(4)-(6)",
    "own revocable trust",
    "bank signer",
    "outside contribution",
  ] as const)
    expect(first(cash(50000, "Ben", { kind })).required).toBe(false);
});
it("never treats a future interest as present, an unclassified transfer as cash, or missing facts as no", () => {
  expect(first(cash(1, "Ben", { kind: "future interest" })).required).toBe(true);
  for (const kind of [
    "other",
    "shares",
    "real estate",
    "ABLE",
    "insurance policy",
    "forgiven loan",
    "late custodial transfer",
    "business interest",
  ] as const) {
    expect(first(cash(1000, "Ben", { kind }))).toMatchObject({
      required: null,
      stops: [expect.stringContaining(kind)],
    });
  }
  expect(first({ ...trump("Ben"), birthYear: 2008 }).stops.join()).toMatch(/18/);
  expect(first({ ...trump("Ben"), date: "2026-06-30" }).stops.join()).toMatch(/July/);
  expect(
    example([cash(5000)], { ...one, giver: { status: "US" } }).answers[0]?.required,
  ).toBeNull();
  expect(due([cash(20000)], { ...one, giver: { status: "US" } })).toEqual([true]);
  for (const key of Object.keys(cash(5)))
    expect(giftInput.safeParse({ ...one, gifts: [{ ...cash(5), [key]: undefined }] }).success).toBe(
      false,
    );
});
it("requires cash and all five safe harbor facts before it excuses filing", () => {
  const gift = trump("Ben");
  for (const flag of ["cashContribution", "birthYear"])
    expect(first({ ...gift, [flag]: undefined }).required).toBeNull();
  for (const flag of ["trumpTax", "otherReturn"])
    expect(due([gift], { ...one, giver: { ...one.giver, [flag]: undefined } })).toEqual([null]);
  expect(first({ ...gift, cashContribution: false }).stops.join()).toMatch(/cash/);
  expect(first({ ...gift, cashContribution: true }, cash(50000, "Alex"), small).rows).toHaveLength(
    3,
  );
});
it("checks facts before suggesting a split and asks about a spouse's prior filing", () => {
  const given = {
    ...two,
    partner: { ...one.giver, history: ["already filed for this year"] },
  } satisfies GiftInput;
  expect(example([cash(25000)], given).answers[0]?.maySplit).toBe(false);
  expect(
    example([cash(25000)], {
      ...two,
      split: true,
      partner: { status: "US" },
    }).answers[0]?.questions.join(),
  ).toMatch(/already filed/);
  expect(
    example([cash(25000)], { ...two, household: "changed", split: true }).answers[0]?.stops.join(),
  ).toMatch(/marriage/);
  expect(
    example([community(38000)], { ...two, household: "domestic partners" }).answers[0]?.stops
      .length,
  ).toBeGreaterThan(0);
});
it("keeps exclusions for small loans only on an explicit answer and checks named history stops", () => {
  const loan = cash(9000, "Ben", { kind: "below-market loan", loanPeak: 10000, investment: false });
  expect(first(loan).required).toBe(false);
  expect(first({ ...loan, investment: undefined }).required).toBeNull();
  for (const gift of [
    { ...loan, investment: true },
    { ...loan, loanPeak: 10000.01 },
  ])
    expect(first(gift).stops.join()).toMatch(/loan/);
  expect(
    example([cash(40000)], {
      ...one,
      giver: { ...one.giver, history: ["earlier unfiled return"] },
    }).answers[0]?.stops.join(),
  ).toMatch(/earlier unfiled/);
});

it("stops when the account contribution leaves tax and when a claimed election exceeds its year's maximum", () => {
  const tax = { ...one, giver: { ...one.giver, trumpTax: true } };
  expect(example([trump("Ben")], tax).answers[0]?.stops.join()).toMatch(/tax/);
  const old = {
    ...one,
    giver: { ...one.giver, prior529: [{ ...fifth, year: 2022, elected: 80000 }] },
  };
  expect(due([cash(3000)], old)).toEqual([false]);
  expect(due([cash(3000.01)], old)).toEqual([true]);
  expect(
    due([cash(1)], { ...old, giver: { ...old.giver, prior529: [{ ...fifth, year: 2022 }] } }),
  ).toEqual([null]);
});
it("checks ownership and the relevant gift facts before a negative answer", () => {
  expect(first(cash(50000, "Ben", { owner: "partner" })).required).toBeNull();
  expect(first(cash(20000, "Ben", { kind: "tuition" })).required).toBeNull();
  expect(example([cash(50000, "Pat", { kind: "spouse" })], two).answers[0]?.required).toBeNull();
  for (const status of ["nonresident noncitizen", "died"] as const)
    expect(
      example([cash(50000)], { ...one, giver: { ...one.giver, status } }).answers[0]?.stops.join(),
    ).toContain(status);
});

it("counts the reimbursed portion on the recipient's insurance payment date, even across years", () => {
  const medical = cash(15000, "Ben", {
    kind: "medical",
    direct: true,
    date: "2025-12-11",
    reimbursed: 5000,
    reimbursedOn: "2026-01-15",
  });
  expect(first(medical, cash(15000))).toMatchObject({
    required: true,
    rows: [{ date: "2026-01-15", amount: 5000 }, { amount: 15000 }],
  });
  expect(
    due([medical, cash(15000, "Ben", { date: "2025-12-12" })], { ...one, year: 2025 }),
  ).toEqual([false]);
  expect(first({ ...medical, reimbursedOn: undefined }).required).toBeNull();
  expect(first({ ...medical, reimbursedOn: "2025-10-01" }).required).toBeNull();
});
it("does not stack the spouse exclusion on an earlier gift to the same person", () => {
  const before = cash(19000, "Pat", { kind: "spouse", marriedThen: false, date: "2026-01-11" });
  const after = cash(194000, "Pat", { kind: "spouse", marriedThen: true, date: "2026-10-10" });
  const home = { ...two, household: "changed" } as const;
  expect(due([before, after], home)).toEqual([null, false]);
  expect(due([before, { ...after, citizen: false }], home)).toEqual([true, false]);
  expect(due([before, { ...after, citizen: true }], home)).toEqual([false, false]);
  expect(due([before, { ...after, amount: 175000 }], home)).toEqual([false, false]);
  expect(due([{ ...before, to: ["Alex"] }, after], home)).toEqual([false, false]);
});
it("asks about a Trump beneficiary's generation only when filing and names a GST stop", () => {
  const gift = trump("Gus");
  expect(first(gift).questions).toEqual([]);
  const trigger = cash(50000);
  expect(first(trigger, gift).questions.join()).toMatch(/skip/);
  expect(first(trigger, { ...gift, skip: true })).toMatchObject({
    required: true,
    stops: [expect.stringMatching(/skip/)],
  });
  expect(first(trigger, { ...gift, skip: false }).questions).toEqual([]);
});

describe("Form 709 review of each giver's year", () => {
  const own = cash(60000, "Cleo");
  const changed: GiftInput = { ...two, household: "changed" };
  const married = cash(100000, "Pat", {
    kind: "spouse",
    marriedThen: true,
    date: "2026-01-09",
    citizen: true,
  });
  const outside = cash(15000, "PAT", {
    kind: "spouse",
    marriedThen: false,
    date: "2026-09-09",
  });

  it.each([
    [cash(100, "church", { kind: "charity", owner: "joint" }), false],
    [community(70000), true],
  ] as const)("keeps a separate gift eligible beside %o", (other, partnerFiles) => {
    const gifts = [own, other];
    expect(example(gifts, two).answers).toMatchObject([
      { required: true, maySplit: true },
      { required: partnerFiles, maySplit: false },
    ]);
    expect(example(gifts, { ...two, split: true }).answers[0]?.stops.join()).toMatch(
      /joint|community/i,
    );
  });

  it("offers a review after a change of status but not for a known pre-wedding gift", () => {
    expect(example([own], changed).answers[0]?.maySplit).toBe(true);
    expect(example([{ ...outside, amount: 60000 }], changed).answers[0]?.maySplit).toBe(false);
    expect(example([own], { ...changed, split: true }).answers[0]?.stops.join()).toMatch(
      /marriage/i,
    );
  });

  it("counts separate money in the same total, never another recipient's shared gift", () => {
    const ownHalf = cash(1, "ben", { owner: "partner" });
    expect(example([community(38000), ownHalf], two).answers).toMatchObject([
      { required: false, maySplit: false },
      { required: true, maySplit: true },
    ]);
    expect(example([community(70000), small], two).answers[0]?.maySplit).toBe(false);
  });

  it("offers a split for new money alongside a fifth, not for the fifth or an account alone", () => {
    const home = { ...two, giver: running.giver };
    expect(example([cash(1)], home).answers[0]?.maySplit).toBe(true);
    expect(example([cash(1)], { ...home, split: true }).answers[0]?.stops.join()).toMatch(/529/);
    expect(example([trump("Ben")], home).answers[0]?.maySplit).toBe(false);
    expect(example([community(38000)], home).answers[0]?.maySplit).toBe(false);
  });

  it.each([
    ["Ben Smith", " BEN  smith "],
    ["José", "Jose\u0301"],
    ["Straße", "STRASSE"],
    ["Νίκος", "Νίκοσ"],
  ])("one exclusion for %s and %s", (label, variant) => {
    expect(first(cash(15000, label), cash(15000, variant))).toMatchObject({
      required: true,
      totals: [{ to: label, amount: 30000 }],
      rows: [{ exclusion: 15000 }, { exclusion: 4000 }],
    });
    expect(first(cash(15000, label, { to: [label, variant] })).required).toBeNull();
  });

  it("shows distinct labels for confirmation even when nobody files", () => {
    expect(first(cash(15000, "José"), cash(15000, "Jose")).required).toBe(false);
    expect(first(cash(15000), cash(15000, "Benjamin"))).toMatchObject({
      required: false,
      rows: [],
      totals: [
        { to: "Ben", amount: 15000 },
        { to: "Benjamin", amount: 15000 },
      ],
    });
    expect(example([cash(0.01, "BEN")], running).answers[0]).toMatchObject({
      totals: [{ to: "BEN", amount: 19000.01 }],
    });
  });

  it("sums spouse labels before checking the single noncitizen spouse limit", () => {
    const gift = { ...married, amount: 150000, citizen: false };
    const other = { ...gift, to: ["my wife"] };
    expect(example([gift, other], two).answers[0]).toMatchObject({
      required: true,
      stops: [expect.stringMatching(/noncitizen/)],
      totals: [{ to: "Pat", amount: 300000 }],
    });
    expect(due([gift, { ...other, amount: 44000 }], two)).toEqual([false, false]);
    expect(due([gift, { ...other, citizen: undefined }], two)).toEqual([null, false]);
  });

  it("stops for gifts after divorce even in reverse input order, not for gifts before marriage", () => {
    for (const gift of [outside, cash(15000, "Pat", { date: outside.date })]) {
      expect(example([gift, married], changed).answers[0]).toMatchObject({
        required: null,
        stops: [expect.stringMatching(/divorce|after the marriage/i)],
      });
    }
    expect(
      example([outside, { ...married, date: "2026-10-02" }], changed).answers[0],
    ).toMatchObject({
      required: false,
      stops: [],
      totals: [{ to: "Pat", amount: 115000 }],
    });
    expect(due([married, small], changed)).toEqual([false, false]);
  });

  describe.each(["married", "changed"] as const)("split choice when %s", (household) => {
    const files = { required: true, stops: [], questions: [], maySplit: true };
    const inactive = { required: false, stops: [], questions: [], maySplit: false, totals: [] };

    it("keeps the choice open without a partner record", () => {
      const home = { ...one, household };
      expect(example([own], home).answers).toMatchObject([files, inactive]);
      expect(example([small], home).answers[0]?.maySplit).toBe(false);
    });

    it.each([undefined, "died", "nonresident noncitizen"] as const)(
      "checks the non-giver's status (%s) separately from who files",
      (status) => {
        const donor = { ...files, maySplit: status !== "nonresident noncitizen" };
        const home = { ...two, household, partner: { status } };
        expect(example([own], home).answers).toMatchObject([donor, inactive]);
        const reverse = { ...two, household, giver: { status } };
        expect(example([{ ...own, owner: "partner" }], reverse).answers).toMatchObject([
          inactive,
          donor,
        ]);
      },
    );

    it("does not reopen a declined split", () => {
      for (const status of [undefined, "died"] as const) {
        const home = { ...two, household, partner: { status }, split: false };
        expect(example([own], home).answers).toMatchObject([
          { ...files, maySplit: false },
          inactive,
        ]);
      }
    });
  });

  it.each([undefined, "nonresident noncitizen", "died"] as const)(
    "still checks status %s for shared gifts or an active 529 election",
    (status) => {
      const home = { ...two, partner: { status } };
      expect(example([own, { ...small, owner: "partner" }], home).answers[0]?.maySplit).toBe(false);
      expect(example([community(70000)], home).answers[1]?.required).toBeNull();
      expect(
        example([], { ...home, partner: { status, prior529: [fifth] } }).answers[1]?.required,
      ).toBeNull();
    },
  );

  it.each(["giver", "partner"] as const)(
    "keeps the split review with the only active donor (%s)",
    (owner) => {
      const inactive = owner === "giver" ? "partner" : "giver";
      for (const status of [undefined, "US", "nonresident noncitizen", "died"] as const) {
        const home = { ...two, split: true, [inactive]: { status } };
        const { answers } = example([{ ...own, owner }], home);
        expect(answers.find((answer) => answer.owner === inactive)).toMatchObject({
          required: false,
          questions: [],
          stops: [],
          totals: [],
        });
        const donor = answers.find((answer) => answer.owner === owner)!;
        expect(donor.required).toBe(true);
        expect(donor.stops.join()).toMatch(/split/i);
        expect(donor.questions.join()).toMatch(/already filed/i);
        if (status === undefined) expect(donor.questions.join()).toMatch(/citizen|resident/i);
        if (status && status !== "US") expect(donor.stops.join()).toContain(status);
      }
    },
  );
});
