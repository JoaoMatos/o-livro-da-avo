import { describe, expect, test } from "vitest";
import { createAutoCapture } from "@/lib/reading/auto-capture";
import { type GreyImage, SCAN_WIDTH, scanForText, sceneDistance, sceneOf } from "@/lib/reading/text-detector";

const HEIGHT = 400;
const PAPER = 235;
const INK = 40;

// Enough of a 5x7 typeface to print real words.
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
};

function paint(level: (x: number, y: number) => number): GreyImage {
  const pixels = new Uint8Array(SCAN_WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < SCAN_WIDTH; x += 1) pixels[y * SCAN_WIDTH + x] = level(x, y);
  }
  return { pixels, width: SCAN_WIDTH, height: HEIGHT };
}

function printed(lines: number, { paper = PAPER, ink = INK, slope = 0 } = {}): GreyImage {
  const text = "LISBOA TEJO ELETRICO SOBE A SERRA ";
  const dot = 2;
  const advance = 6 * dot;
  const leading = 24;
  return paint((x, y) => {
    const row = Math.round(y - 60 + x * slope);
    const line = Math.floor(row / leading);
    if (line < 0 || line >= lines || x < 40 || x >= 440) return paper;
    const letter = LETTERS[text[(Math.floor((x - 40) / advance) + line * 5) % text.length] ?? " "];
    const pixel = letter?.[Math.floor((row % leading) / dot)]?.[Math.floor(((x - 40) % advance) / dot)];
    return pixel === "1" ? ink : paper;
  });
}

describe("scanForText", () => {
  test.each([
    ["a paragraph", printed(6)],
    ["a caption of one line", printed(1)],
    ["light letters on a dark page", printed(4, { paper: 30, ink: 230 })],
    ["a page held at an angle", printed(6, { slope: 0.08 })],
    ["a page in poor light", printed(6, { paper: 110, ink: 45 })],
  ])("finds %s", (_label, image) => {
    expect(scanForText(image).found).toBe(true);
  });

  test.each([
    ["a blank page", paint(() => PAPER)],
    ["a chequered floor", paint((x, y) => ((x >> 4) + (y >> 4)) % 2 === 0 ? 240 : 40)],
    ["rows of windows", paint((x, y) => (x % 40 < 18 && y % 60 < 30 ? 60 : 210))],
    ["the bars of a balcony", paint((x, y) => (x % 12 < 4 && y % 80 < 30 ? 30 : 220))],
    // A fixed scramble: the same "leaves" on every run.
    ["leaves", paint((x, y) => ((((x >> 1) * 73856093) ^ ((y >> 1) * 19349663)) >>> 3) % 256)],
  ])("does not take %s for text", (_label, image) => {
    expect(scanForText(image).found).toBe(false);
  });
});

describe("createAutoCapture", () => {
  const page = sceneOf(printed(6));
  const elsewhere = sceneOf(paint((x) => (x < 200 ? 40 : 200)));

  /** Feed the same sample every 200 ms and return each decision. */
  function run(capture: ReturnType<typeof createAutoCapture>, found: boolean, scene = page, from = 0, samples = 6) {
    return Array.from({ length: samples }, (_, i) => capture.next({ found, scene, now: from + i * 200 }));
  }

  test("takes the photo once the text has been still for a moment", () => {
    const decisions = run(createAutoCapture(undefined), true);
    expect(decisions.slice(0, 4)).toEqual(["holding", "holding", "holding", "holding"]);
    expect(decisions).toContain("capture");
  });

  test("waits while there is no text", () => {
    expect(new Set(run(createAutoCapture(undefined), false, page, 0, 30))).toEqual(new Set(["searching"]));
  });

  test("shaking hands only delay the photo", () => {
    const capture = createAutoCapture(undefined);
    const decisions = Array.from({ length: 14 }, (_, i) =>
      capture.next({ found: true, scene: i % 2 === 0 ? page : elsewhere, now: i * 200 }),
    );
    expect(decisions.slice(0, 10)).not.toContain("capture");
    expect(decisions).toContain("capture");
  });

  test("one blurred image does not start the wait again", () => {
    const capture = createAutoCapture(undefined);
    run(capture, true, page, 0, 3);
    expect(capture.next({ found: false, scene: page, now: 600 })).toBe("holding");
    expect(run(capture, true, page, 800, 2)).toContain("capture");
  });

  test("does not take the same page again until the phone has moved away", () => {
    const capture = createAutoCapture(page);
    expect(run(capture, true, page, 0, 30)).not.toContain("capture");
    capture.next({ found: false, scene: elsewhere, now: 7_000 });
    expect(run(capture, true, page, 7_600)).toContain("capture");
  });
});

test("a small tremble is a small distance, another page is a large one", () => {
  const page = sceneOf(printed(6));
  expect(sceneDistance(page, page)).toBe(0);
  expect(sceneDistance(page, sceneOf(printed(6, { slope: 0.005 })))).toBeLessThan(2.5);
  expect(sceneDistance(page, sceneOf(paint(() => 60)))).toBeGreaterThan(6);
});
