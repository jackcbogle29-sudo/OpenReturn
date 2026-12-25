/*
 * The one gate before a model while documents are read on this computer (readHere.ts): Cade's
 * own redactor (cade/src/mastra/agents/idRedactor.ts) on a request of this app. It reads each
 * file and puts its text in its place, covers private values with tokens in all that is sent,
 * and stops the request when a value that is on file is still in it.
 */
import { IdRedactor } from "../../../cade/src/mastra/agents/idRedactor";
import { retryFailures } from "../../../cade/src/mastra/documents/read";
import { OutboundFileError } from "../../../cade/src/mastra/redact/attachments";
import { requireDocumentReader } from "../cadeHost/apart";
import type { LlmMessage } from "./llm";
import { requestContextFor } from "./tools";

type Part = Record<string, unknown> & { type: string };
type Entry = { role: string; content: string | Part[] };

const text = (words: string): Part => ({ type: "text", text: words });

/* A result as data: a field's name says what stands in it. */
function outputOf(content: string): Part {
  try {
    return { type: "json", value: JSON.parse(content) as unknown };
  } catch {
    return { type: "text", value: content };
  }
}

function entryOf(message: LlmMessage): Entry {
  const { role, content, attachment, toolCalls = [], toolCallId, toolName } = message;
  if (role === "tool") {
    const output = outputOf(content);
    return { role, content: [{ type: "tool-result", toolCallId, toolName, output }] };
  }
  const calls = toolCalls.map(({ id, name, arguments: input }) => ({
    type: "tool-call",
    toolCallId: id,
    toolName: name,
    input,
  }));
  if (!attachment) return { role, content: [text(content), ...calls] };
  /* Pages made for a model that sees them: whoever made them did not ask the setting. */
  if (!attachment.unread) throw new OutboundFileError();
  requireDocumentReader();
  const { unread: data, filename } = attachment;
  return { role, content: [{ type: "file", data, filename }, text(content)] };
}

function messageOf(message: LlmMessage, parts: Part[]): LlmMessage {
  const { attachment: _, ...rest } = message;
  if (message.role === "tool") {
    const { type, value } = parts[0].output as Part;
    return { ...rest, content: type === "json" ? JSON.stringify(value) : String(value) };
  }
  const words = parts.filter(({ type }) => type === "text").map((part) => String(part.text));
  const inputs = parts.filter(({ type }) => type === "tool-call").map(({ input }) => input);
  return {
    ...rest,
    content: words.join("\n\n"),
    ...(message.toolCalls && {
      toolCalls: message.toolCalls.map((call, index) => ({
        ...call,
        arguments: inputs[index] as Record<string, unknown>,
      })),
    }),
  };
}

export async function redacted(args: {
  system: string[];
  messages: LlmMessage[];
  /** Who owns the return: its vault keeps what the tokens stand for. */
  userId: string;
  signal?: AbortSignal;
}): Promise<{ system: string[]; messages: LlmMessage[] }> {
  const { system, messages, userId, signal } = args;
  /* A new message: the person may have sent a file again that failed. */
  const latest = messages.at(-1);
  if (latest?.role === "user") retryFailures();
  const asked: Entry[] = [
    ...system.map((content) => ({ role: "system", content })),
    ...messages.map(entryOf),
  ];
  const request = {
    prompt: asked,
    requestContext: requestContextFor(userId),
    abortSignal: signal,
  } as unknown as Parameters<IdRedactor["processLLMRequest"]>[0];
  const redactor = new IdRedactor(latest?.role === "user" ? latest.attachment?.unread : undefined);
  const { prompt } = (await redactor.processLLMRequest(request)) as { prompt: Entry[] };
  if (prompt.length !== asked.length) throw new OutboundFileError();
  return {
    system: prompt.slice(0, system.length).map(({ content }) => content as string),
    messages: messages.map((message, index) =>
      messageOf(message, prompt[system.length + index].content as Part[]),
    ),
  };
}
