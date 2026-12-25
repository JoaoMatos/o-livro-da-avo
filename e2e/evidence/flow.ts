import { PERSONAL_LINK } from "../support/env";
import { TRANSLATION } from "../support/book";
import { expect, test } from "./capture";

// The main flow of this app, for `pnpm evidence`: open the app, let it find
// the text by itself, read it, and go back for another page. Each `capture`
// is one numbered screenshot. The camera and the translation are simulated.

test("a reader points at the book and reads it in Portuguese", async ({ page, capture }) => {
  await page.goto(PERSONAL_LINK);
  await expect(page.getByText("Já vejo o texto. Segure firme.")).toBeVisible();
  await capture("text-found");

  await expect(page.getByText(TRANSLATION[1] ?? "")).toBeVisible();
  await capture("translation");

  await page.getByRole("button", { name: "Ler outro texto" }).click();
  await expect(page.getByText("Aponte para o texto do livro")).toBeVisible();
  await capture("camera");

  await expect(page.getByRole("button", { name: "Ler agora" })).toBeVisible({ timeout: 8_000 });
  await capture("button-offered");

  await page.goto("/pt-PT");
  await expect(page.getByRole("heading", { name: "Falta o seu link" })).toBeVisible();
  await capture("without-the-link");
});
