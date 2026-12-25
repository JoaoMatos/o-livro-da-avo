import { type APIRequestContext, expect, test } from "@playwright/test";
import { TRANSLATION } from "./support/book";
import { E2E_BASE_URL, TEST_ACCESS_KEY } from "./support/env";

const JPEG_START = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const photo = (ending: string) => Buffer.concat([JPEG_START, Buffer.from(ending)]);

function send(request: APIRequestContext, data: Buffer, headers: Record<string, string> = {}) {
  return request.post("/api/translate", {
    data,
    headers: { origin: E2E_BASE_URL, "content-type": "image/jpeg", "x-chave": TEST_ACCESS_KEY, ...headers },
  });
}

test("translates a photo", async ({ request }) => {
  const response = await send(request, photo("página"));
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ paragraphs: TRANSLATION });
  expect(response.headers()["cache-control"]).toBe("no-store");
});

test("answers with nothing when there is nothing to read", async ({ request }) => {
  const response = await send(request, photo("sem-texto"));
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ paragraphs: [] });
});

test("hides why a translation failed", async ({ request }) => {
  const response = await send(request, photo("avaria"));
  expect(response.status()).toBe(502);
  expect(await response.json()).toEqual({ error: { code: "translation_failed" } });
});

test("refuses whoever does not have the key", async ({ request }) => {
  for (const key of ["", "wrong"]) {
    const response = await send(request, photo("página"), { "x-chave": key });
    expect(response.status()).toBe(401);
  }
});

test("refuses what is not a photo, or is too large", async ({ request }) => {
  expect((await send(request, Buffer.from("not a photo"))).status()).toBe(400);
  expect((await send(request, Buffer.concat([JPEG_START, Buffer.alloc(3_000_001)]))).status()).toBe(400);
});

test("refuses other sites and other methods", async ({ request }) => {
  expect((await send(request, photo("página"), { origin: "https://evil.example" })).status()).toBe(403);
  const headers = { origin: E2E_BASE_URL };
  for (const method of ["get", "put", "patch", "delete"] as const) {
    expect((await request[method]("/api/translate", { headers })).status(), method).toBe(405);
  }
});
