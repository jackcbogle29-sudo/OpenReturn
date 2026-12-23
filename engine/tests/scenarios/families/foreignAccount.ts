/*
 * The entry of formTypes.ts for a foreign bank's statement. No reader takes one:
 * the app records both facts from what the filer says and shows.
 */

import { makeForeignFinancialAssetFactKey, makeInterestFactKey } from "../../../src/facts/index.js";
import { bankAccountFacts, bankAccountStatementLayout } from "../documents/bankAccountStatement.js";
import { one, type FormTypeSpec, type FormValues } from "./formTypeSpec.js";

export const foreignAccount: Omit<FormTypeSpec<FormValues["foreign-account"]>, "layouts"> & {
  layouts: { bank: typeof bankAccountStatementLayout };
} = {
  title: "Foreign bank statement",
  layouts: { bank: bankAccountStatementLayout },
  people: ({ printedName, issuer, accountNumber, owner = "taxpayer", joint }) => {
    const { street, city, zip, state } = issuer;
    const country = new Intl.DisplayNames("en", { type: "region" }).of(state) ?? state;
    return {
      institution: { name: printedName, address: { street, city, postalCode: zip, country } },
      accountNumber,
      owner: joint ? "joint_with_spouse" : owner,
    };
  },
  facts: (value, slug) => {
    const { asset, interest } = bankAccountFacts(value);
    return [
      ...one("foreign", makeForeignFinancialAssetFactKey(slug), asset),
      ...(interest.box1 ? one("investment_income", makeInterestFactKey(slug), interest) : []),
    ];
  },
  onReturn: ({ interestInDollars }) => ({ interestPayers: interestInDollars }),
};
