/*
 * A foreign bank's year-end statement of one deposit account, from one value:
 * the page is that of foreignAssetStatement.ts, and the two facts that hold the
 * account (Form 8938) and its interest follow from the same numbers.
 */

import type {
  ForeignFinancialAssetFactValue,
  ForeignInstitution,
  InterestFactValue,
} from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import { drawForeignStatement } from "./foreignAssetStatement.js";
import type { DrawLayout } from "./layout.js";

/* A foreign bank account over one year, in its own currency. The facts follow from it. */
export interface BankAccountStatement {
  institution: ForeignInstitution;
  accountNumber: string;
  owner: ForeignFinancialAssetFactValue["owner"];
  /* ISO 4217: "NOK". */
  currency: string;
  /* January first; null for a month in which the account was not open. */
  monthEnd: Array<number | null>;
  opened?: string; // MM/DD/YYYY, when in the year
  closed?: string;
  interest: Array<{ date: string; amount: number; taxWithheld?: number }>; // date: MM/DD/YYYY
}

/* The facts that hold the statement: the account for Form 8938, and its interest. */
export function bankAccountFacts(statement: BankAccountStatement): {
  asset: ForeignFinancialAssetFactValue;
  interest: InterestFactValue;
} {
  const { institution, accountNumber, owner, currency, monthEnd, opened, closed } = statement;
  const paid = statement.interest;
  const byDate = paid.map(({ date, amount, taxWithheld }) => ({
    date,
    amounts: { box1: amount, ...(taxWithheld !== undefined && { box6: taxWithheld }) },
  }));
  const tax = sum(...paid.map(({ taxWithheld }) => taxWithheld));
  return {
    asset: {
      part: "deposit_account",
      owner,
      accountNumber,
      maximumValue: Math.max(...monthEnd.map((balance) => balance ?? 0)),
      yearEndValue: monthEnd.at(-1) ?? 0,
      foreignCurrency: { code: currency },
      institution,
      ...(opened && { openedOrAcquired: opened }),
      ...(closed && { closedOrDisposed: closed }),
    },
    interest: {
      payerName: institution.name,
      box1: sum(...paid.map(({ amount }) => amount)),
      ...(tax > 0 && { box6: tax, box7: institution.address.country }),
      foreignCurrency: { code: currency, byDate },
    },
  };
}

export const bankAccountStatementLayout: DrawLayout<BankAccountStatement> = (
  ctx,
  statement,
  { recipient },
  taxYear,
) => {
  const { asset, interest } = bankAccountFacts(statement);
  const holder = {
    holderNames: recipient.name,
    holderAddress: [recipient.street, recipient.cityStateZip],
    taxYear,
  };
  const income = statement.interest.length > 0 ? { interest } : {};
  const balances = statement.monthEnd.map((balance) => balance ?? undefined);
  drawForeignStatement(ctx, asset, income, holder, balances);
};
