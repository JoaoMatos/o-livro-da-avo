/**
 * Draw the home-screen icons from `app/icon.svg`. Run it after changing the
 * drawing: `node scripts/icons.ts`. The PNG files are kept in Git.
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const drawing = readFileSync("app/icon.svg", "utf8");
// Phones cut these into their own shape, so the colour must reach the corners.
const fullBleed = drawing.replace('rx="112"', 'rx="0"');

const icons = [
  { path: "public/icons/icon-192.png", size: 192, svg: drawing, scale: 1 },
  { path: "public/icons/icon-512.png", size: 512, svg: drawing, scale: 1 },
  { path: "public/icons/icon-maskable-512.png", size: 512, svg: fullBleed, scale: 0.86 },
  { path: "app/apple-icon.png", size: 180, svg: fullBleed, scale: 1 },
];

const browser = await chromium.launch();
for (const { path, size, svg, scale } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const background = scale < 1 ? "#12305f" : "transparent";
  await page.setContent(
    `<style>html,body{margin:0;background:${background}}svg{display:block;width:100vw;height:100vh;transform:scale(${scale})}</style>${svg}`,
  );
  await page.screenshot({ path, omitBackground: true });
  await page.close();
  console.log(`Wrote ${path}`);
}
await browser.close();
