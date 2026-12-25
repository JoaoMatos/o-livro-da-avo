import { readBinaryBody } from "@/lib/http/body";
import { log } from "@/lib/http/log";
import { json, problem } from "@/lib/http/responses";
import { route } from "@/lib/http/route";
import { isAccessKey } from "@/lib/reading/access";
import { TranslationError } from "@/lib/reading/answer";
import { translatePhoto } from "@/lib/reading/openai";
import { ACCESS_HEADER, isJpeg, MAX_PHOTO_BYTES } from "@/lib/reading/schema";
import { countTranslation } from "@/lib/reading/usage";

/**
 * A photo of a page in, its text in Portuguese out. The photo lives in
 * memory for the length of the request: it is never stored or logged.
 */
export const POST = route(async (request) => {
  // Before reading the body: a stranger cannot make the server do any work.
  if (!isAccessKey(request.headers.get(ACCESS_HEADER))) return problem("unauthorized", 401);

  const photo = await readBinaryBody(request, MAX_PHOTO_BYTES);
  if (photo === undefined || !isJpeg(photo)) return problem("invalid_input", 400);

  if (!(await countTranslation())) return problem("daily_limit", 429);

  try {
    return json(await translatePhoto(photo));
  } catch (error) {
    if (!(error instanceof TranslationError)) throw error;
    log("error", "translation failed", {
      requestId: request.headers.get("x-request-id") ?? "none",
      reason: error.code,
    });
    return problem("translation_failed", 502);
  }
});
