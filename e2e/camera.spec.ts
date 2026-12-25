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
  await expect(page.getByText("Só se o telemóvel não ler sozinho.")).toBeInViewport({ ratio: 1 });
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
