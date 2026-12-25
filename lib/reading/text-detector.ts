/**
 * Finds printed text in a small grey image, on the phone, many times a
 * second. It only has to answer "is this worth a photo?": the model does the
 * reading, and answers with nothing when there was no text after all.
 *
 * The book is full of photos, so telling text from windows, tiles and
 * leaves matters. A line of text is a thin band full of short strokes, with
 * clean paper above and below, whose strokes change from row to row, and
 * which continues sideways. The image is cut into narrow vertical strips and
 * the bands are followed from strip to strip, so a page held at a slight
 * angle still has clean gaps inside each strip.
 */

/** Width of the image to scan. Text large enough to read well has strokes of a few pixels here. */
export const SCAN_WIDTH = 480;

const STRIPS = 10;
const LOCAL_RADIUS = 12;
/** Ink differs from its surroundings by at least this much, in grey levels and as a share of them. */
const INK_CONTRAST = 14;
const INK_SHARE = 0.12;
const LONGEST_STROKE = 20;
/** Print stands out from its paper by this many grey levels. */
const MIN_PRINT_CONTRAST = 40;
/** How much paper may vary, as a share of the contrast with the ink. */
const EVEN_PAPER = 0.16;
const MIN_PAPER_SHARE = 0.42;
const MIN_CLEAN_GAP = 0.85;
const MIN_LINE_HEIGHT = 4;
const MAX_LINE_HEIGHT = 44;
/** A line of text crosses at least this many strips. */
const MIN_LINE_STRIPS = 3;
/** One long line, or two short ones. */
const MIN_TOTAL_STRIPS = 5;

export interface GreyImage {
  readonly pixels: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export interface TextScan {
  /** True when the image looks like it has printed text. */
  readonly found: boolean;
  /** How crisp the image is. Only comparable between images of the same scene. */
  readonly sharpness: number;
}

export function toGrey(rgba: Uint8ClampedArray, width: number, height: number): GreyImage {
  const pixels = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < pixels.length; i += 1, j += 4) {
    pixels[i] = ((rgba[j] ?? 0) * 77 + (rgba[j + 1] ?? 0) * 150 + (rgba[j + 2] ?? 0) * 29) >> 8;
  }
  return { pixels, width, height };
}

/** Where the ink is: -1 for pixels clearly darker than what surrounds them, 1 for clearly lighter ones. */
function findInk({ pixels, width, height }: GreyImage): Int8Array {
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += pixels[y * width + x] ?? 0;
      sums[(y + 1) * stride + x + 1] = (sums[y * stride + x + 1] ?? 0) + row;
    }
  }

  const ink = new Int8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - LOCAL_RADIUS);
    const bottom = Math.min(height, y + LOCAL_RADIUS + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - LOCAL_RADIUS);
      const right = Math.min(width, x + LOCAL_RADIUS + 1);
      const sum =
        (sums[bottom * stride + right] ?? 0) -
        (sums[top * stride + right] ?? 0) -
        (sums[bottom * stride + left] ?? 0) +
        (sums[top * stride + left] ?? 0);
      const around = sum / ((bottom - top) * (right - left));
      const contrast = (pixels[y * width + x] ?? 0) - around;
      if (Math.abs(contrast) > Math.max(INK_CONTRAST, around * INK_SHARE)) ink[y * width + x] = Math.sign(contrast);
    }
  }
  return ink;
}

type Polarity = 1 | -1;

/** Short strokes of ink that a horizontal line crosses between two columns. */
function strokesInRow(ink: Int8Array, rowStart: number, from: number, to: number, polarity: Polarity): number {
  let strokes = 0;
  let run = 0;
  for (let x = from; x <= to; x += 1) {
    if (x < to && ink[rowStart + x] === polarity) {
      run += 1;
    } else {
      if (run > 0 && run <= LONGEST_STROKE) strokes += 1;
      run = 0;
    }
  }
  return strokes;
}

interface Band {
  readonly middle: number;
  readonly height: number;
  /** Grey level of the paper around the letters. */
  readonly paper: number;
}

interface Area {
  readonly from: number;
  readonly to: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * The grey level of the paper, when the band is ink on something as even as
 * paper. Tiles, stones and crowds have strokes too, but nothing even behind
 * them: that is what tells a photo from a line of text.
 */
function paperBehind(image: GreyImage, { from, to, top, bottom }: Area, polarity: Polarity): number | undefined {
  const levels: number[] = [];
  for (let y = top; y < bottom; y += 1) {
    for (let x = from; x < to; x += 1) levels.push(image.pixels[y * image.width + x] ?? 0);
  }
  levels.sort((a, b) => a - b);
  const at = (share: number) => levels[Math.min(levels.length - 1, Math.floor(levels.length * share))] ?? 0;
  const paper = polarity === -1 ? at(0.8) : at(0.2);
  const ink = polarity === -1 ? at(0.03) : at(0.97);
  const contrast = Math.abs(paper - ink);
  if (contrast < MIN_PRINT_CONTRAST) return undefined;

  const tolerance = Math.max(4, contrast * EVEN_PAPER);
  const isPaper = (level: number) => Math.abs(level - paper) <= tolerance;
  if (levels.filter(isPaper).length < levels.length * MIN_PAPER_SHARE) return undefined;

  // Above and below a line there is only paper.
  let clean = 0;
  for (const rows of [
    [top - 1, top, top + 1],
    [bottom - 2, bottom - 1, bottom],
  ]) {
    const best = Math.max(
      ...rows.map((y) => {
        if (y < 0 || y >= image.height) return 0;
        let even = 0;
        for (let x = from; x < to; x += 1) if (isPaper(image.pixels[y * image.width + x] ?? 0)) even += 1;
        return even / (to - from);
      }),
    );
    if (best >= MIN_CLEAN_GAP) clean += 1;
  }
  return clean === 2 ? paper : undefined;
}

/** The bands in one strip that could be a piece of a line of text. */
function bandsInStrip(ink: Int8Array, image: GreyImage, from: number, to: number, polarity: Polarity): Band[] {
  const bands: Band[] = [];
  let start = 0;
  let dense = 0;
  let changes = 0;
  let previous = 0;
  for (let y = 0; y <= image.height; y += 1) {
    const strokes = y < image.height ? strokesInRow(ink, y * image.width, from, to, polarity) : 0;
    if (strokes >= 2) {
      if (previous < 2) {
        start = y;
        dense = 0;
        changes = 0;
      } else if (strokes !== previous) {
        changes += 1;
      }
      if (strokes >= 3) dense += 1;
    } else if (previous >= 2) {
      const height = y - start;
      // Letters change shape from row to row; the bars of a window or a tile do not.
      const letters = dense >= 2 && changes >= Math.max(2, height * 0.12);
      if (letters && height >= MIN_LINE_HEIGHT && height <= MAX_LINE_HEIGHT) {
        // Tall letters and accents reach a little beyond the dense part.
        const reach = Math.ceil(height * 0.35);
        const area = { from, to, top: Math.max(0, start - reach), bottom: Math.min(image.height, y + reach) };
        const paper = paperBehind(image, area, polarity);
        if (paper !== undefined) bands.push({ middle: start + height / 2, height, paper });
      }
    }
    previous = strokes;
  }
  return bands;
}

function continues(line: Band, next: Band): boolean {
  const tallest = Math.max(line.height, next.height);
  const shortest = Math.min(line.height, next.height);
  return (
    tallest <= shortest * 2.2 &&
    Math.abs(line.middle - next.middle) <= Math.max(3, tallest * 0.5) &&
    Math.abs(line.paper - next.paper) <= 30
  );
}

/** Follow each line of text from strip to strip, and add up how far they all reach. */
function hasLines(ink: Int8Array, image: GreyImage, polarity: Polarity): boolean {
  const stripWidth = Math.floor(image.width / STRIPS);
  let open: { band: Band; strips: number; missed: boolean }[] = [];
  let total = 0;
  const finish = (strips: number) => {
    if (strips >= MIN_LINE_STRIPS) total += strips;
  };

  for (let strip = 0; strip < STRIPS; strip += 1) {
    const bands = bandsInStrip(ink, image, strip * stripWidth, (strip + 1) * stripWidth, polarity);
    const next = bands.map((band) => {
      const line = open.find((candidate) => continues(candidate.band, band));
      return { band, strips: (line?.strips ?? 0) + 1, missed: false };
    });
    for (const line of open) {
      if (bands.some((band) => continues(line.band, band))) continue;
      // One strip may fall on the space between two words.
      if (line.missed) finish(line.strips);
      else next.push({ ...line, missed: true });
    }
    open = next;
  }
  for (const line of open) finish(line.strips);
  return total >= MIN_TOTAL_STRIPS;
}

function sharpnessOf({ pixels, width, height }: GreyImage): number {
  let total = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const around = (pixels[i - 1] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i - width] ?? 0) + (pixels[i + width] ?? 0);
      total += Math.abs(4 * (pixels[i] ?? 0) - around);
    }
  }
  return total / Math.max(1, (width - 2) * (height - 2));
}

export function scanForText(image: GreyImage): TextScan {
  const ink = findInk(image);
  return {
    // Dark ink on a light page, or light ink on a dark photo.
    found: hasLines(ink, image, -1) || hasLines(ink, image, 1),
    sharpness: sharpnessOf(image),
  };
}

const SCENE_COLUMNS = 24;
const SCENE_ROWS = 24;

/** A tiny blurred version of the image, to tell whether the camera moved. */
export type Scene = readonly number[];

export function sceneOf({ pixels, width, height }: GreyImage): Scene {
  const sums = new Array<number>(SCENE_COLUMNS * SCENE_ROWS).fill(0);
  const counts = new Array<number>(SCENE_COLUMNS * SCENE_ROWS).fill(0);
  for (let y = 0; y < height; y += 2) {
    const row = Math.floor((y * SCENE_ROWS) / height);
    for (let x = 0; x < width; x += 2) {
      const cell = row * SCENE_COLUMNS + Math.floor((x * SCENE_COLUMNS) / width);
      sums[cell] = (sums[cell] ?? 0) + (pixels[y * width + x] ?? 0);
      counts[cell] = (counts[cell] ?? 0) + 1;
    }
  }
  return sums.map((sum, cell) => sum / Math.max(1, counts[cell] ?? 1));
}

/** Average difference between two scenes, from 0 (the same) to 255. */
export function sceneDistance(a: Scene, b: Scene): number {
  const total = a.reduce((sum, value, cell) => sum + Math.abs(value - (b[cell] ?? 0)), 0);
  return total / Math.max(1, a.length);
}
