import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * True when the key is the one in the personal link. The app has no
 * accounts; this keeps strangers from spending the owner's OpenAI credit.
 */
export function isAccessKey(key: string | null | undefined): key is string {
  if (typeof key !== "string") return false;
  return timingSafeEqual(digest(key), digest(env().ACCESS_KEY));
}
