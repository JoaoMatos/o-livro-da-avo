import "server-only";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { translationDays } from "@/db/schema";

/**
 * Far more than a day of reading, and a ceiling on what a leaked link or a
 * fault can cost.
 */
export const DAILY_LIMIT = 300;

/** Count one more translation today. False when the daily limit is reached. */
export async function countTranslation(): Promise<boolean> {
  const counted = await db()
    .insert(translationDays)
    .values({ day: sql`current_date`, count: 1 })
    .onConflictDoUpdate({
      target: translationDays.day,
      set: { count: sql`${translationDays.count} + 1` },
      setWhere: lt(translationDays.count, DAILY_LIMIT),
    })
    .returning({ count: translationDays.count });
  return counted.length > 0;
}
