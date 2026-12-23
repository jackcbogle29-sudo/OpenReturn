/*
 * A form's registry entry. Each form declares it once, in its own folder
 * (`<relativeDir>/spec.ts`), and the jurisdiction's index.ts lists the specs.
 * Own module so jurisdiction registries avoid a circular import of registry.ts.
 */

import type { BaseFilingInfo } from "./baseFilingInfo.js";
import type { LineLookup, LinesVerdict } from "./filesWhenItsLines.js";
import type { FilingInfo } from "./filingInfo.js";
import type { DeclaredAttachment } from "./requiredAttachments.js";
import type { ResolverInputs } from "./resolverInputs.js";

interface FormSpecFields {
  formId: string;
  shortId: string;
  displayName: string;
  relativeDir: string;
  /*
   * An explicit call, not a side-effect import, so tree-shaking cannot drop
   * the bindings. Without it the form's fields stay undefined (blank PDF).
   */
  register?: () => void;
}

/* What a form's spec.ts declares: its resolver's return type is the form's own slots. */
export interface DeclaredFormSpec<TInfo extends BaseFilingInfo> extends FormSpecFields {
  /* Who files, and the form's slots. filingInfo.ts joins the return types of every spec. */
  resolveInfo: (inputs: ResolverInputs) => TInfo;
  copies?: FormCopies<TInfo>;
  /*
   * A form that files when its own lines say so (Form 6251: line 7 more than line
   * 10). The test reads the form's lines figured on the settled return; the
   * resolver lists filesByItsLinesFallback (filesWhenItsLines.ts).
   */
  filesWhenItsLines?(lines: LineLookup, info: TInfo): LinesVerdict;
  /*
   * The documents this form's return must include that are not a form: an
   * explanation, an appraisal (requiredAttachments.ts). Declared in the form's
   * requiredAttachments.ts.
   */
  attachments?: ReadonlyArray<DeclaredAttachment<TInfo>>;
}

/* A spec in the registry's lists, where every form gets the merged FilingInfo. */
export interface FormSpec extends FormSpecFields {
  resolveInfo: (inputs: ResolverInputs) => BaseFilingInfo;
  copies?: {
    count(info: FilingInfo | undefined): number;
    select(info: FilingInfo | undefined, index: number): FilingInfo | undefined;
    laterCopyPages?: LaterCopyPages<FilingInfo>;
  };
  filesWhenItsLines?(lines: LineLookup, info: FilingInfo): LinesVerdict;
  attachments?: ReadonlyArray<DeclaredAttachment<FilingInfo>>;
}

/*
 * The pages (0-based) a later copy appends: one list for every later copy, or
 * a rule that gives each copy its own (a copy that continues only one of the
 * form's parts). The rule reads the return's info, as count does, and the
 * copy's index, 1 for the first later copy.
 */
export type LaterCopyPages<TInfo> =
  readonly number[] | ((info: TInfo | undefined, index: number) => readonly number[]);

/* The evaluator passes the merged FilingInfo, which holds the form's own slots. */
export interface FormCopies<TInfo extends BaseFilingInfo> {
  count(info: TInfo | undefined): number;
  select<T extends TInfo>(info: T | undefined, index: number): T | undefined;
  /*
   * The pages each later copy appends; absent means every page. Form 8863 says
   * "Use additional copies of page 2 as needed for each student".
   */
  laterCopyPages?: LaterCopyPages<TInfo>;
}

export function makeFormSpec<TInfo extends BaseFilingInfo>(
  args: DeclaredFormSpec<TInfo>,
): DeclaredFormSpec<TInfo> {
  return args;
}
