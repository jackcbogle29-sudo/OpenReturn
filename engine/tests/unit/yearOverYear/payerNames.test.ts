import { describe, expect, it } from "vitest";
import {
  addressWords,
  isSameStreet,
  isShortForm,
  payerWords,
  sameWords,
  yearOverYearSlug,
} from "../../../src/yearOverYear/payerNames";

describe("one payer, printed in two ways", () => {
  it.each([
    ["Lakeview Partners Fund II LP", "LAKEVIEW PARTNERS FUND II, L.P.", true],
    ["Prairie Fed Credit Union", "PRAIRIE FCU", true],
    ["First Prairie Bank, N.A.", "FIRST PRAIRIE BANK", true],
    ["First Prairie Bank N A", "First Prairie Bank", true],
    ["P.L. Harbor Bank", "PL Harbor Bank National Association", true],
    ["From K-1: Lakeview Partners Fund II LP", "Lakeview Partners Fund II LP", true],
    ["Harbor Ridge", "Harbor Ridge Brokerage Services LLC", true],
    ["MARLOW KEENE & CO INC #1234-5678", "Keene", true],
    ["Marlow Keene & Co - U.S. Treasury interest", "Marlow Keene & Co", true],
    ["U.S. Treasury", "US Department of the Treasury", true],
    ["Pocket Unified SD", "Pocket Unified School District", true],
    ["US TREASURY DIRECT", "U.S. Treasury (TreasuryDirect)", true],
    ["US TREASURY DIRECT", "U.S. Treasury", true],
    ["United States Treasury interest", "US Treasury", true],
    ["U.S. Bank, N.A.", "US TREASURY DIRECT", false],
    /* A near namesake: accepted, since both rarely exist and a halved amount is still asked. */
    ["Prairie Bank", "First Prairie Bank", true],
    ["Lakeview Partners Fund I LP", "Lakeview Partners Fund II LP", false],
    ["First National Bank", "First National Bank of Prairie City", false],
    ["Prairie Savings Bank", "Crestline Bank", false],
    ["Keene Brokerage Services", "The Keene Group", false],
    /* Asked, with both names in the question. */
    ["PLHarbor Bank NA", "P.L. Harbor Bank", false],
  ])("%s | %s: %s", (one, other, same) => {
    const [first, second] = [payerWords(one), payerWords(other)];
    expect(sameWords(first, second) || isShortForm(first, second)).toBe(same);
  });

  it.each([
    ["1200 Maple Ave, San Jose, CA 95113", "1200 Maple Avenue", true],
    ["1200 N. Maple Ave Unit 3, San Jose CA", "1200 North Maple Ave #3", true],
    ["1310 Maple Ave, San Jose", "1200 Maple Ave", false],
    ["Tullis Draw Lease, Rankin, TX 79778", "Tullis Draw Lease", true],
    ["Mockernut 17-20 Unit 1H & 2H", "Mockernut 17-20 Unit Wells 1H and 2H", true],
  ])("the property %s | %s: %s", (one, other, same) => {
    expect(isSameStreet(addressWords(one), addressWords(other))).toBe(same);
  });

  it("makes the id of last year's name, whatever this year's form prints", () => {
    expect(yearOverYearSlug("investment", "FIRST PRAIRIE BANK, N.A.")).toBe("first-prairie-bank");
    expect(yearOverYearSlug("rental", "1200 Maple Ave, San Jose, CA")).toBe("1200-maple-avenue");
    expect(yearOverYearSlug("person", "Ana-Maria Reyes")).toBe("ana-maria-reyes");
    expect(yearOverYearSlug("wages", "The Company, Inc.")).toBe("the-company-inc");
    expect(yearOverYearSlug("rental", "")).toBe("unnamed");
  });
});
