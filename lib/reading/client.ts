import { z } from "zod";
import { ACCESS_HEADER, type Reading, readingSchema } from "./schema";

// Browser only.

const TIMEOUT_MS = 40_000;

export type ReadingProblem = "offline" | "failed" | "daily_limit" | "wrong_link";

export type ReadingResult =
  | { readonly ok: true; readonly reading: Reading }
  | { readonly ok: false; readonly problem: ReadingProblem };

const problemSchema = z.object({ error: z.object({ code: z.string() }) });

/** Send a photo and get its text in Portuguese. Never throws. */
export async function requestReading(photo: Blob, accessKey: string): Promise<ReadingResult> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch("/api/translate", {
      method: "POST",
      headers: { "content-type": "image/jpeg", [ACCESS_HEADER]: accessKey },
      body: photo,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.json();
  } catch {
    return { ok: false, problem: navigator.onLine ? "failed" : "offline" };
  }

  if (response.ok) {
    const reading = readingSchema.safeParse(body);
    return reading.success ? { ok: true, reading: reading.data } : { ok: false, problem: "failed" };
  }
  const problem = problemSchema.safeParse(body);
  const code = problem.success ? problem.data.error.code : undefined;
  if (code === "daily_limit") return { ok: false, problem: "daily_limit" };
  if (code === "unauthorized") return { ok: false, problem: "wrong_link" };
  return { ok: false, problem: "failed" };
}
