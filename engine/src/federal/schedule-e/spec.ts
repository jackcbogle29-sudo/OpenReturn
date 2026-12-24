/* The registry entry of this form, declared in its own folder: index.ts of the jurisdiction lists it. */

import { makeFormSpec } from "../../formSpec.js";
import { register } from "./bindings.js";
import { copyCountForProperties } from "./columns.js";
import { partIICopies } from "./partII.js";
import { partIIICopies } from "./partIII.js";
import { resolveScheduleEInfo } from "./resolveInfo.js";

export const scheduleESpec = makeFormSpec({
  formId: "schedule-e",
  shortId: "schedule-e",
  displayName: "Schedule E",
  relativeDir: "federal/schedule-e",
  register,
  resolveInfo: resolveScheduleEInfo,
  /*
   * "If you have more than three rental real estate or royalty properties,
   * complete and attach as many Schedules E as you need to list them. But
   * answer lines A and B and fill in lines 23a through 26 on only one
   * Schedule E" (irs-1040se-inst-2025::sec::income-or-loss-from-rental-real::b01).
   * More rows of Part II or III go on "a continuation sheet using the same
   * format", with the totals on "the same Schedule E on which you entered the
   * combined totals in Part I" (::parts-ii-and-iii::b01). Copy 0 holds the
   * totals and Parts IV and V; a later copy appends page 1 with the next three
   * properties, and page 2 with the next rows of lines 28 and 33.
   */
  copies: {
    count: (info) =>
      info === undefined
        ? 1
        : Math.max(
            copyCountForProperties(info.rentalProperties?.length ?? 0),
            partIICopies(info),
            partIIICopies(info),
          ),
    select: (info, index) => info && { ...info, scheduleECopyIndex: index },
    laterCopyLines: (fieldId) =>
      fieldId.startsWith("schedule-e.0.") || /\.line\.(28|33)_row_/.test(fieldId),
  },
});
