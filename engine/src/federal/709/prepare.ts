import { buildCatalogFromFixtures, fixtureFileSchema } from "../../catalog.js";
import { defineForm, type FormSpec } from "../../defineForm.js";
import { evaluateForm } from "../../engine.js";
import type { BaseFilingInfo, FilingInfo } from "../../filingInfo.js";
import { checkGifts } from "../../giftTax/filing.js";
import { giftInput, type GiftInput, type Owner } from "../../giftTax/input.js";
import { key } from "../../giftTax/shares.js";
import type { BlankPdfLoader } from "../../index.js";
import { fillFromCatalog } from "../../render/fillFromCatalog.js";
import { makeDecisionsView, makeFactsView, type EvaluatedForm } from "../../types.js";
import raw from "./catalog.json";
import {
  donorDetails,
  duplicateRecipient,
  issues,
  type Answer,
  type DonorDetails,
} from "./details.js";
import { finishPdf, PrintStop, unprintable } from "./print.js";
import { general, scheduleA } from "./schedules.js";
import { amount, priorGifts, taxComputation } from "./tax.js";
import type { Form709 } from "./types.js";

const id = "form-709";
const catalog = buildCatalogFromFixtures([fixtureFileSchema.parse(raw)]);
interface GiftInfo extends BaseFilingInfo {
  paper: Partial<Form709>;
}

// The only per-donor state lives in this evaluation. No copies or 1040 resolvers.
function evaluate(paper: Partial<Form709>) {
  const fields = catalog.getFields(id);
  /*
   * The engine treats undefined as a blocked line. Only unused widgets
   * (continuations, other schedules, preparer, etc.) get an explicit blank.
   */
  const bindings = Object.fromEntries(
    fields.map((field) => {
      const name = field.fieldId.slice(id.length + 1) as keyof Form709;
      return [
        name,
        (_form: unknown, info: GiftInfo) =>
          Object.hasOwn(info.paper, name)
            ? info.paper[name]
            : field.valueType === "boolean"
              ? false
              : "",
      ];
    }),
  );
  const formatters = Object.fromEntries(
    fields
      .filter((field) => field.valueType === "numeric")
      .map((field) => [field.fieldId.slice(id.length + 1), amount]),
  );
  defineForm<Form709, GiftInfo>(id, {
    bindings: bindings as FormSpec<Form709, GiftInfo>["bindings"],
    formatters,
  });
  const info: GiftInfo = {
    paper,
    mustFile: { [id]: { decisionKey: "gift.filing", value: true, derivation: undefined } },
  };
  // The shared context type includes all income slots. This catalog reads only GiftInfo.
  return evaluateForm(
    id,
    {
      taxYear: 2026,
      facts: makeFactsView([]),
      decisions: makeDecisionsView([]),
      filingInfo: info as BaseFilingInfo as FilingInfo,
    },
    catalog,
  );
}

interface Prepared {
  owner: Owner;
  form: EvaluatedForm;
  attachment?: string;
}

function prepare(answer: Answer, data: GiftInput, details: unknown, stops: string[]): Prepared[] {
  const parsed = donorDetails.safeParse(details);
  const { owner, rows } = answer;
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      stops.push(owner + ": check Form 709 details " + issue.path.join(".") + ".");
    return [];
  }
  const donor = parsed.data;
  const missing = issues(answer, data, donor);
  if (missing.length) {
    stops.push(...missing.map((reason) => owner + ": " + reason));
    return [];
  }
  const count = new Set(rows.map((row) => key(row.to))).size;
  const married =
    data.household === "changed" ? donor.married === true : data.household === "married";
  const paper = general(donor, married, count);
  scheduleA(paper, answer, data, donor);
  const problems: string[] = [];
  const attachment = priorGifts(paper, donor, problems);
  Object.assign(paper, taxComputation(paper, problems));
  if (problems.length) {
    stops.push(...problems.map((reason) => owner + ": " + reason));
    return [];
  }
  const bad = unprintable(paper);
  if (bad) {
    const label = catalog.getField(id + "." + bad)?.label;
    stops.push(owner + ": the Form 709 font cannot print a character in " + label + ".");
    return [];
  }
  const form = evaluate(paper);
  if (
    !form.mustFile.ok ||
    !form.mustFile.value ||
    form.missingInputs.length ||
    form.fields.some((field) => !field.result.ok)
  )
    stops.push(owner + ": unresolved Form 709 lines. Have a preparer finish.");
  return [{ owner, form, attachment }];
}

export interface GiftReturn extends Prepared {
  pdfBytes: Buffer;
}

const handoff = [
  "Review and sign each return separately. Include the Schedule B calculation when present.",
  "For 2026, ordinarily file by April 15, 2027. Forms 4868 or 8892 can extend filing, not payment. Neither is prepared here.",
  "Mail to Department of the Treasury, Internal Revenue Service Center, Kansas City, MO 64999.",
  "Spouses splitting gifts mail both returns in one envelope. A preparer must handle splitting.",
].join(" ");

/*
 * Finish every check for both donors before loading a single blank. A failed
 * write also discards the other donor's form, including all attachments.
 */
export async function prepareGiftReturns(
  input: GiftInput,
  details: Partial<Record<Owner, DonorDetails>>,
  loadBlank: BlankPdfLoader,
  options: { flatten?: boolean } = {},
) {
  const parsed = giftInput.safeParse(input);
  const stops: string[] = [];
  const returns: GiftReturn[] = [];
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      stops.push("Check gift details: " + issue.path.join(".") + ".");
    return {
      answers: [],
      notice: "State gift taxes were not checked. Have a preparer finish.",
      returns,
      stops,
      handoff: undefined,
    };
  }
  const data = parsed.data;
  const checked = checkGifts(data);
  for (const answer of checked.answers) {
    stops.push(
      ...[...answer.questions, ...answer.stops].map((reason) => answer.owner + ": " + reason),
    );
    const duplicate = duplicateRecipient(answer, details?.[answer.owner]);
    if (duplicate) stops.push(answer.owner + ": " + duplicate);
  }
  const result = { ...checked, stops, returns, handoff: undefined as string | undefined };
  if (stops.length || data.year !== 2026) return result;
  const forms = checked.answers.flatMap((answer) =>
    answer.required ? prepare(answer, data, details?.[answer.owner], stops) : [],
  );
  if (
    forms.length === 2 &&
    details.giver?.ssn.replaceAll("-", "") === details.partner?.ssn.replaceAll("-", "")
  )
    stops.push("Check the two donors' social security numbers. They must be distinct.");
  if (stops.length || !forms.length) return result;
  try {
    const blankPdfBytes = await loadBlank({ relativeDir: "federal/709", taxYear: 2026 });
    for (const prepared of forms) {
      const filled = await fillFromCatalog({
        blankPdfBytes,
        form: prepared.form,
        catalog,
        flatten: false,
      });
      if (filled.warnings.length) throw new Error("Form 709 field not written");
      returns.push({
        ...prepared,
        pdfBytes: await finishPdf(filled.pdfBytes, prepared.form, catalog, options.flatten),
      });
    }
  } catch (error) {
    stops.push(
      error instanceof PrintStop
        ? error.message
        : "Could not fill every field of the official 2026 Form 709. Check the blank and donor details with a preparer.",
    );
    return { ...result, returns: [] as GiftReturn[] };
  }
  return { ...result, handoff };
}
