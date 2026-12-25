import { expect, test } from "@playwright/test";
import { cameraWithBook } from "./support/camera";
import { queryTestDatabase } from "./support/db";
import { PERSONAL_LINK } from "./support/env";

test.use(cameraWithBook);

test("stops at the daily limit, and says when to come back", async ({ page }) => {
  await queryTestDatabase(
    `insert into translation_days (day, count) values (current_date, 300)
     on conflict (day) do update set count = 300`,
  );
  await page.goto(PERSONAL_LINK);
  await expect(page.getByRole("heading", { name: "Hoje já leu muitos textos" })).toBeVisible();
  expect(await queryTestDatabase("select count from translation_days where day = current_date")).toEqual([
    { count: 300 },
  ]);
});
