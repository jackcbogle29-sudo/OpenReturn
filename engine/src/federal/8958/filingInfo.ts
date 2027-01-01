import type { BaseFilingInfo } from "../../filingInfo.js";
import type { Form8958Table } from "./form.js";
import type { Form8958Shares } from "./shares.js";

export interface Form8958FilingInfo extends BaseFilingInfo {
  /* A yes means all pay and other income must be accounted for, including separate items. */
  splitsCommunityIncome?: boolean;
  /* The rows of lines 1–12; undefined when the form does not file. */
  form8958?: Form8958Table;
  /* What the items give the return, by Form 1040 line (shares.ts); undefined when the form does not file. */
  form8958Shares?: Form8958Shares;
}
