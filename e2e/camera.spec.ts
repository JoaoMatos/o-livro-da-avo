import { expect, type Page, test } from "@playwright/test";
import { cameraWithWall } from "./support/camera";
import { PERSONAL_LINK } from "./support/env";

test.use(cameraWithWall);

test("with no text in view nothing is sent, and a button is offered after a while", async ({ page }) => {
  let sent = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/translate")) sent += 1;
  });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler agora" })).toBeVisible({ timeout: 8_000 });
  await expect(page.getByText("Se nada acontecer, toque no botão.")).toBeInViewport({ ratio: 1 });
  expect(sent).toBe(0);
});

test("explains what to do when the camera is refused", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Refused", "NotAllowedError"));
  });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByRole("heading", { name: "É preciso usar a câmara" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar outra vez" })).toBeVisible();
});

test("uses the whole screen of an iPhone, and nothing moves when the button appears", async ({ page }) => {
  const screen = { width: 393, height: 852 };
  const clock = 59;
  await page.setViewportSize(screen);
  const devTools = await page.context().newCDPSession(page);
  await devTools.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: clock, bottom: 34, left: 0, right: 0 } });
  await page.goto(PERSONAL_LINK);
  const instruction = page.getByText("Aponte para o texto do livro");
  await expect(instruction).toBeVisible();

  const frame = page.locator(".reading-frame");
  const framed = await frame.boundingBox();
  const text = await instruction.boundingBox();
  if (framed === null || text === null) throw new Error("The camera screen is not visible");
  // iOS blurs what is under the clock and just below it.
  expect(framed.y).toBeGreaterThan(clock + 24);
  // No empty block under the instruction while there is no button.
  expect(screen.height - (text.y + text.height)).toBeLessThan(40);

  const hint = page.getByText("Se nada acontecer, toque no botão.");
  await expect(hint).toBeInViewport({ ratio: 1, timeout: 8_000 });
  expect(await frame.boundingBox()).toEqual(framed);
  const button = await page.getByRole("button", { name: "Ler agora" }).boundingBox();
  const hinted = await hint.boundingBox();
  if (button === null || hinted === null) throw new Error("The button is not visible");
  expect(hinted.y).toBeGreaterThan(framed.y + framed.height);
  // First what to do, then the button, the last thing on the screen.
  expect(button.y).toBeGreaterThan(hinted.y + hinted.height);
});

/** Count how many times the camera is opened: each one can be a question on the screen. */
async function countCameraOpenings(page: Page, { iPhone }: { iPhone: boolean }) {
  await page.addInitScript((isIPhone) => {
    if (isIPhone) Object.defineProperty(navigator, "standalone", { value: true });
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (constraints) => {
      const { dataset } = document.documentElement;
      dataset.cameraOpenings = String(Number(dataset.cameraOpenings ?? 0) + 1);
      return getUserMedia(constraints);
    };
  }, iPhone);
}

async function setVisibility(page: Page, state: "visible" | "hidden") {
  await page.evaluate((value) => {
    Object.defineProperty(document, "visibilityState", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}

const cameraOpenings = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.cameraOpenings));

test("an iPhone is not asked for the camera again after the app was in the background", async ({ page }) => {
  await countCameraOpenings(page, { iPhone: true });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();

  await setVisibility(page, "hidden");
  await expect(page.getByText("A abrir…")).toBeVisible();
  await setVisibility(page, "visible");
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  expect(await cameraOpenings(page)).toBe(1);
});

test("an iPhone camera that comes back frozen is opened again", async ({ page }) => {
  await countCameraOpenings(page, { iPhone: true });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();

  await setVisibility(page, "hidden");
  await page.evaluate(() => {
    HTMLVideoElement.prototype.requestVideoFrameCallback = () => 0;
  });
  await setVisibility(page, "visible");
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  expect(await cameraOpenings(page)).toBe(2);
});

test("other phones close the camera in the background", async ({ page }) => {
  await countCameraOpenings(page, { iPhone: false });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();

  const cameraIsOn = () =>
    page.locator("video").evaluate((video) => {
      if (!(video instanceof HTMLVideoElement) || !(video.srcObject instanceof MediaStream)) return undefined;
      return video.srcObject.active;
    });
  expect(await cameraIsOn()).toBe(true);
  await setVisibility(page, "hidden");
  await expect.poll(cameraIsOn).toBe(false);
  await setVisibility(page, "visible");
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  expect(await cameraOpenings(page)).toBe(2);
});
