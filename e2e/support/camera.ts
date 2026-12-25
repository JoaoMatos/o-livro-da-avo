import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";
import { PAGE_TEXT, PAGE_TITLE } from "./book";

// Chromium can play a video as if it were the phone's camera, so the tests
// go through the real camera code. The video is made here, not kept in Git.
const FOLDER = join(process.cwd(), "node_modules", ".cache", "test-camera");
const BOOK_VIDEO = join(FOLDER, "book-page.mjpeg");
const WALL_VIDEO = join(FOLDER, "wall.mjpeg");

function cameraWith(video: string) {
  return {
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        `--use-file-for-fake-video-capture=${video}`,
      ],
    },
  };
}

/** The camera points at a page of the book. */
export const cameraWithBook = cameraWith(BOOK_VIDEO);
/** The camera points at a wall, with nothing to read. */
export const cameraWithWall = cameraWith(WALL_VIDEO);

// Text from top to bottom: the fonts of each machine break the lines elsewhere,
// and there has to be text inside the frame on every screen size.
const BOOK = `
  <style>
    body { margin: 0; height: 1440px; background: #6b4a33; }
    .page { position: absolute; inset: 60px -200px 60px 90px; padding: 90px 330px 0 90px; background: #f3efe6; color: #2a2622; transform: rotate(-1.5deg); }
    h1 { margin: 0 0 26px; font: bold 40px Georgia, serif; }
    p { margin: 0 0 26px; font: 31px/1.5 Georgia, serif; }
  </style>
  <div class="page"><h1>${PAGE_TITLE}</h1>${`<p>${PAGE_TEXT}</p>`.repeat(5)}</div>`;

const WALL = `<body style="margin:0;height:1440px;background:linear-gradient(160deg,#d9cdb8,#b7a88f)"></body>`;

/** Make the videos the first time the tests run on this machine. */
export async function prepareCameraVideos(): Promise<void> {
  if (existsSync(BOOK_VIDEO) && existsSync(WALL_VIDEO)) return;
  mkdirSync(dirname(BOOK_VIDEO), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1440 } });
  for (const [path, html] of [
    [BOOK_VIDEO, BOOK],
    [WALL_VIDEO, WALL],
  ] as const) {
    await page.setContent(html);
    const frame = await page.screenshot({ type: "jpeg", quality: 85 });
    // A motion JPEG video is JPEG images one after the other.
    writeFileSync(path, Buffer.concat(Array.from({ length: 10 }, () => frame)));
  }
  await browser.close();
}
