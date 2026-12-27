# Which states to build after Texas

A suggested order, with the numbers behind it. It is a proposal: no code, and nothing here is decided.

1. **Washington**
2. **Florida and Nevada**
3. **Illinois, New York, North Carolina, Georgia, Pennsylvania**

The first two steps follow from the Texas findings (`docs/texas.md` in #1234). They were not scored. The third is a scored ranking of 40 states with a tax on wages, plus DC. California is left out because it is built.

## Washington, Florida and Nevada

They have no tax on wages, so they reuse the Texas work: pull requests 1 to 6 in `docs/texas.md`, with each state's own row in the sales tax table.

| | Washington | Florida | Nevada |
|---|---|---|---|
| Residents, July 2026 | 8,023,225 | 23,663,798 | 3,291,983 |
| Self-prepared e-filed returns, fiscal 2025 | 2,017,466 | 4,304,078 | 674,651 |
| Use of AI, US average = 1.00 | 1.25 | 1.07 | 1.12 |
| Community property | yes | no | yes |
| State return for a person | capital gains, if tax is owed | none | none |

- **Why Washington is first:** the target user of #1227 has high W-2 income, RSUs and large investments, and Washington is the only one of the three with a state return for that person. This is a judgement, not a score. By population alone, Florida comes first.
- **Washington's capital gains return:** only a person who owes the tax files it, with a copy of the federal return. The standard deduction for 2025 is $278,000. Real estate and retirement accounts are exempt ([Department of Revenue](https://dor.wa.gov/taxes-rates/other-taxes/capital-gains-tax)).
- **Community property:** income from separate property stays separate in Washington and Nevada, as in California. Texas is different.
- **Coming later:** Washington has a 9.9% tax on income over $1 million from tax year 2028. A lawsuit against it is pending ([Baker Tilly](https://www.bakertilly.com/insights/washington-millionaires-tax-election-results)).

## The scored states

| Place | State | Score | Residents | Use of AI | Work, 0 to 100 |
|---|---|---|---|---|---|
| 1 | New York | 100 | 19,900,119 | 1.28 | 72 |
| 2 | Illinois | 93 | 12,662,091 | 1.04 | 26 |
| 3 | North Carolina | 76 | 11,290,301 | 0.92 | 25 |
| 4 | Georgia | 71 | 11,355,196 | 1.00 | 35 |
| 5 | Pennsylvania | 67 | 13,048,688 | 0.84 | 36 |
| 6 | New Jersey | 62 | 9,543,179 | 1.06 | 36 |
| 7 | Colorado | 54 | 6,015,054 | 1.21 | 24 |
| 8 | Michigan | 54 | 10,126,665 | 0.73 | 25 |

**Why Illinois goes before New York:** the scores are close, and Illinois is about half the work once the fixed cost below is counted (56 against 102).

**Score** = share of US residents × use of AI ÷ (30 + work), scaled so that New York is 100.

- **Use of AI:** the geometric mean of Microsoft's share of people who use AI (Q1 2026) and Anthropic's index of Claude use per person (May 2026), each against the US average.
- **Work:** points for what the state's own 2025 forms print. Oklahoma, Maine and Vermont use 2024 forms, and a few of New Mexico's lines come from its 2021 form.
- **The 30:** a guess at what every state costs before its own rules.

| Points for work | At most |
|---|---|
| Additions and subtractions | 25 |
| Starting point: federal taxable income 0, AGI 5, the state's own 15 | 15 |
| Rates and extra tax calculations | 15 |
| Local return | 15 |
| Credits | 10 |
| Part-year and nonresident return | 10 |
| The state's own itemized deductions | 5 |
| Separate columns for spouses | 5 |

## How far to trust it

- **Firm:** Illinois is first or second in all 14 named weightings, and in the top three in all 5,000 random ones. New York is first or second in 11 of the 14, and never lower than fourth.
- **Less firm:** the order of North Carolina, Georgia and Pennsylvania. It changes with the weights.
- **Pennsylvania** includes the separate local return that most residents file. Without it, Pennsylvania is third.
- **Work is an index, not hours.** A long list of credit codes counts for more than one catch-all line.
- **Not measured:** who would use AI for a tax return. No source says.
- **ChatGPT ranks** in the data are undated. They are a cross-check and not in the score.

## Files

- `states.csv`: every state, with its figures, its points and links to the forms that were counted
- `sources.csv`: where each figure comes from, what it measures and its bias
- `sensitivity.txt`: the order under each weighting
