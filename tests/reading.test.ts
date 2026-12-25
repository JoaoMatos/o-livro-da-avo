import { describe, expect, test } from "vitest";
import { readBinaryBody } from "@/lib/http/body";
import { parseAnswer, TranslationError } from "@/lib/reading/answer";
import { fitWithin, regionUnderFrame } from "@/lib/reading/frame";
import { isJpeg, readingSchema, tidyReading } from "@/lib/reading/schema";

function answerWith(text: string, status = "completed"): unknown {
  return {
    status,
    output: [
      { type: "reasoning", summary: [] },
      { type: "message", role: "assistant", content: [{ type: "output_text", text, annotations: [] }] },
    ],
  };
}

describe("the model's answer", () => {
  test("becomes paragraphs, without the blank ones", () => {
    const text = JSON.stringify({ paragraphs: [" O elétrico 28 ", "", "Sobe a Graça."] });
    expect(parseAnswer(answerWith(text))).toEqual({ paragraphs: ["O elétrico 28", "Sobe a Graça."] });
  });

  test("may say there is nothing to read", () => {
    expect(parseAnswer(answerWith('{"paragraphs":[]}'))).toEqual({ paragraphs: [] });
  });

  test.each([
    ["an answer cut short", answerWith('{"paragraphs":["O elé', "incomplete")],
    ["text that is not JSON", answerWith("Desculpe, não posso ajudar.")],
    ["another shape", answerWith('{"text":"Olá"}')],
    ["a refusal", { status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "No" }] }] }],
    ["an error body", { error: { message: "bad" } }],
  ])("is refused when it is %s", (_label, body) => {
    expect(() => parseAnswer(body)).toThrow(TranslationError);
  });
});

test("a reading only has paragraphs", () => {
  expect(readingSchema.safeParse({ paragraphs: ["a"], other: 1 }).data).toEqual({ paragraphs: ["a"] });
  expect(readingSchema.safeParse({ paragraphs: [1] }).success).toBe(false);
  expect(tidyReading({ paragraphs: ["  "] })).toEqual({ paragraphs: [] });
});

test("only a JPEG is a photo", () => {
  expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
  expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  expect(isJpeg(new Uint8Array())).toBe(false);
});

describe("readBinaryBody", () => {
  const send = (body: BodyInit | null) => new Request("https://app.example", { method: "POST", body });

  test("returns the bytes up to the limit", async () => {
    expect(await readBinaryBody(send(new Uint8Array([1, 2, 3])), 3)).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("refuses a body that is empty or too large", async () => {
    expect(await readBinaryBody(send(new Uint8Array(4)), 3)).toBeUndefined();
    expect(await readBinaryBody(send(new Uint8Array(0)), 3)).toBeUndefined();
    expect(await readBinaryBody(send(null), 3)).toBeUndefined();
  });
});

describe("regionUnderFrame", () => {
  test("covers what the frame shows, and a little more", () => {
    // The video is shown at half its size, with nothing cropped.
    const region = regionUnderFrame(
      { width: 1000, height: 2000 },
      { width: 500, height: 1000 },
      { x: 50, y: 100, width: 400, height: 500 },
    );
    expect(region).toEqual({ x: 68, y: 160, width: 864, height: 1080 });
  });

  test("allows for the sides that a wide video loses", () => {
    // Scale 0.5: 1000 of the 2000 columns are visible, starting at column 500.
    const region = regionUnderFrame(
      { width: 2000, height: 1000 },
      { width: 500, height: 500 },
      { x: 100, y: 100, width: 300, height: 300 },
    );
    expect(region).toEqual({ x: 676, y: 176, width: 648, height: 648 });
  });

  test("never leaves the video", () => {
    const size = { width: 800, height: 600 };
    expect(regionUnderFrame(size, size, { x: 0, y: 0, ...size })).toEqual({ x: 0, y: 0, ...size });
  });
});

test("fitWithin makes a photo smaller, never larger", () => {
  expect(fitWithin({ width: 3200, height: 2400 }, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
});
