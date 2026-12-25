import { expect, test } from "@playwright/test";
import { TRANSLATION } from "./support/book";
import { cameraWithBook } from "./support/camera";
import { PERSONAL_LINK } from "./support/env";

test.use(cameraWithBook);

const [title = "", text = ""] = TRANSLATION;

test("points at the book and reads it in Portuguese, without pressing anything", { tag: "@mobile" }, async ({ page }) => {
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("A traduzir…")).toBeVisible();

  const result = page.getByRole("article", { name: "O texto em português" });
  await expect(result.getByText(title)).toBeVisible();
  await expect(result.getByText(text)).toBeVisible();
  // Nothing may be cut off at the side on a small screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // One button leads back to the camera. The same page is not translated again by itself...
  await page.getByRole("button", { name: "Ler outro texto" }).click();
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  await page.waitForTimeout(3_000);
  await expect(result).toBeHidden();

  // ...but a button appears for whoever wants it.
  await page.getByRole("button", { name: "Ler agora" }).click();
  await expect(result.getByText(text)).toBeVisible();
});

test("works with the phone on its side", async ({ page }) => {
  await page.setViewportSize({ width: 750, height: 342 });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText(text)).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler outro texto" })).toBeInViewport();
});

test("asks to come closer when the photo cannot be read", async ({ page }) => {
  await page.route("**/api/translate", (route) => route.fulfill({ json: { paragraphs: [] } }));
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Não consegui ler. Aproxime um pouco mais do texto.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ler agora" })).toBeVisible();
});

test("a failure can be tried again with the same photo", async ({ page }) => {
  await page.route("**/api/translate", (route) => route.abort(), { times: 1 });
  await page.goto(PERSONAL_LINK);
  await expect(page.getByRole("heading", { name: "Não deu para traduzir" })).toBeVisible();
  await page.getByRole("button", { name: "Tentar outra vez" }).click();
  await expect(page.getByText(text)).toBeVisible();
});

test("says so when there is no internet", async ({ page, context }) => {
  await page.goto(PERSONAL_LINK);
  // The app is loaded, and has not had time to take a photo yet.
  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "Sem internet" })).toBeVisible();
});
