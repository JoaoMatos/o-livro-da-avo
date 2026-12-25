import { z } from "zod";
import { type Reading, readingSchema, tidyReading } from "./schema";

const responseSchema = z.object({
  status: z.string(),
  output: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).nullish(),
    }),
  ),
});

/** OpenAI did not give a usable answer. `code` is safe to log. */
export class TranslationError extends Error {
  override readonly name = "TranslationError";
  constructor(readonly code: string) {
    super(`Translation failed: ${code}`);
  }
}

/** The reading inside a Responses API answer. Throws when there is none. */
export function parseAnswer(body: unknown): Reading {
  const response = responseSchema.safeParse(body);
  if (!response.success) throw new TranslationError("unexpected_shape");
  if (response.data.status !== "completed") throw new TranslationError(`status_${response.data.status}`);

  const text = response.data.output
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text ?? "")
    .join("");
  if (text === "") throw new TranslationError("no_text");

  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    throw new TranslationError("not_json");
  }
  const reading = readingSchema.safeParse(answer);
  if (!reading.success) throw new TranslationError("unexpected_answer");
  return tidyReading(reading.data);
}
