/*
 * The documents that go with Form 1040 itself. A Schedule K-1 that shows backup
 * withholding (line 25c): "attach a copy of Schedule K-1 (Form 1041) to your
 * return" (irs-1041k1-inst-2025::sec::note-form-1041-t-allocation-of-estimated-tax-payments-to::b01).
 * Schedule K-1 (Form 1065) and (Form 1120-S) say the same for code O
 * (irs-1065k1-inst-2025::sec::box-15-credits::b07, irs-1120sk1-inst-2025::sec::box-13-credits::b06).
 */

import { k1EntityIdOf } from "../../facts/index.js";
import type { BaseFilingInfo } from "../../filingInfo.js";
import type { DeclaredAttachment } from "../../requiredAttachments.js";
import type { ReceivedItem } from "../passThrough/receipts.js";

/*
 * Line 25c's slot. It has its own interface because the slot interfaces pick
 * from each other: an attachment typed on the whole Form1040FilingInfo makes
 * TypeScript resolve them in an order that drops some of the slots.
 */
export interface K1WithholdingInfo extends BaseFilingInfo {
  /** Line 25c: each K-1's backup withholding that is not 0; undefined with none. */
  k1BackupWithholding?: ReceivedItem[];
}

export const form1040Attachments: ReadonlyArray<DeclaredAttachment<K1WithholdingInfo>> = [
  {
    id: "1040.schedule-k-1-withholding",
    title: "Copy of the Schedule K-1 that shows backup withholding",
    kind: "from_another_person",
    source:
      "irs-1041k1-inst-2025::sec::note-form-1041-t-allocation-of-estimated-tax-payments-to::b01",
    requiredFor: (info) => {
      const entities = new Map(
        (info.k1BackupWithholding ?? []).map(({ entity }) => [entity.key, entity]),
      );
      return [...entities.values()].map((entity) => ({
        instance: k1EntityIdOf(entity.key),
        about: entity.name,
      }));
    },
  },
];
