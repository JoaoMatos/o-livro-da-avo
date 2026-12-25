import { expect, test } from "@playwright/test";
import { cameraWithWall } from "./support/camera";
import { PERSONAL_LINK, TEST_ACCESS_KEY } from "./support/env";

test.use(cameraWithWall);

test("the link works without the language in it", async ({ page }) => {
  await page.goto(`/?chave=${TEST_ACCESS_KEY}`);
  await expect(page).toHaveURL(PERSONAL_LINK);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-PT");
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
});

for (const address of ["/pt-PT", "/pt-PT?chave=wrong", "/pt-PT?chave=a&chave=b"]) {
  test(`${address} does not open the app`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Falta o seu link" })).toBeVisible();
    await expect(page.locator("video")).toHaveCount(0);
  });
}

test("the installed app opens the personal link", { tag: "@mobile" }, async ({ page, request }) => {
  await page.goto(PERSONAL_LINK);
  // Browsers only look for the manifest in the head.
  const href = await page.locator("head > link[rel=manifest]").getAttribute("href");
  const response = await request.get(href ?? "");
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest: unknown = await response.json();
  expect(manifest).toMatchObject({ start_url: PERSONAL_LINK, display: "standalone", lang: "pt-PT" });

  for (const icon of ["/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png"]) {
    expect((await request.get(icon)).status(), icon).toBe(200);
  }
});

test("the manifest never reveals the key", async ({ request }) => {
  expect((await request.get("/api/manifest")).status()).toBe(401);
  expect((await request.get("/api/manifest?chave=wrong")).status()).toBe(401);
});

test("without internet, the app opens a page in Portuguese", async ({ page, context }) => {
  await page.goto(PERSONAL_LINK);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sem internet" })).toBeVisible();
});

test("an unknown page is explained in Portuguese", async ({ page }) => {
  const response = await page.goto("/pt-PT/nada");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Esta página não existe" })).toBeVisible();
});
