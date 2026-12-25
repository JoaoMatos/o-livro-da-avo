import { expect, test } from "vitest";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";

test("the interface is in Portuguese, and only supported languages are accepted", () => {
  expect(defaultLocale).toBe("pt-PT");
  expect(hasLocale("pt-PT")).toBe(true);
  expect(hasLocale("en")).toBe(false);
  expect(hasLocale(undefined)).toBe(false);
});
