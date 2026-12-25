import { z } from "zod";

/** The largest photo the app sends and the server accepts. */
export const MAX_PHOTO_BYTES = 3_000_000;

/** The header that carries the key of the personal link. */
export const ACCESS_HEADER = "x-chave";

/**
 * What the model answers and the API returns: the text in Portuguese, one
 * item per paragraph. Empty when the photo has no text that can be read.
 */
export const readingSchema = z.object({
  paragraphs: z.array(z.string()),
});

export type Reading = z.infer<typeof readingSchema>;

/** Drop blank paragraphs, so "nothing readable" has a single shape. */
export function tidyReading(reading: Reading): Reading {
  return { paragraphs: reading.paragraphs.map((text) => text.trim()).filter((text) => text !== "") };
}

/** True for the first bytes of a JPEG file. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
