import { date, integer, pgTable } from "drizzle-orm/pg-core";

/**
 * How many texts were translated each day, for the daily limit in
 * `lib/reading/usage.ts`. A number and nothing else: no photo, no text and
 * nothing about who asked.
 */
export const translationDays = pgTable("translation_days", {
  day: date("day").primaryKey(),
  count: integer("count").notNull(),
});
