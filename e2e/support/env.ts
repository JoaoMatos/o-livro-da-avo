import { LOCAL_ENV_FILE, readEnvFile } from "../../scripts/lib/env-file.ts";

export const E2E_PORT = Number(process.env["E2E_PORT"] ?? 3100);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

/** `pnpm evidence` starts its own server, so it can run while `pnpm dev` does. */
export const EVIDENCE_PORT = Number(process.env["EVIDENCE_PORT"] ?? 3200);
export const EVIDENCE_BASE_URL = `http://localhost:${EVIDENCE_PORT}`;

/** Stands in for the OpenAI API, so no test costs money or needs a key. See fake-openai.ts. */
const FAKE_OPENAI_PORT = Number(process.env["FAKE_OPENAI_PORT"] ?? 3300);

export const TEST_OPENAI_KEY = "test-openai-key";
export const TEST_ACCESS_KEY = "test-access-key-for-the-browser-tests";
/** The personal link, as the reader opens it. */
export const PERSONAL_LINK = `/pt-PT?chave=${TEST_ACCESS_KEY}`;

const TEST_DATABASE_NAME = "app_test";

/** The database the developer or CI already has: from the environment, then from .env.local. */
export function mainDatabaseUrl(): string {
  const url = process.env["DATABASE_URL"] ?? readEnvFile(LOCAL_ENV_FILE)["DATABASE_URL"];
  if (url === undefined || url === "") {
    throw new Error("DATABASE_URL is not set. Run `pnpm setup:local` first.");
  }
  return url;
}

/** A separate database on the same server, used only by `pnpm test:e2e` and `pnpm evidence`. */
export function testDatabaseUrl(): string {
  const url = new URL(mainDatabaseUrl());
  url.pathname = `/${TEST_DATABASE_NAME}`;
  return url.toString();
}

export function testDatabaseName(): string {
  return TEST_DATABASE_NAME;
}

interface TestServer {
  command: string;
  url: string;
  env: Record<string, string>;
  reuseExistingServer: boolean;
  timeout?: number;
}

/** The two servers behind the browser tests and `pnpm evidence`: the app, and the stand-in for OpenAI. */
export function testServers(port: number, baseUrl: string): TestServer[] {
  const fakeOpenai = `http://localhost:${FAKE_OPENAI_PORT}`;
  return [
    {
      command: "node e2e/support/fake-openai.ts",
      url: `${fakeOpenai}/health`,
      env: { PORT: String(FAKE_OPENAI_PORT), OPENAI_API_KEY: TEST_OPENAI_KEY },
      reuseExistingServer: false,
    },
    {
      command: "pnpm build && pnpm start",
      url: `${baseUrl}/api/health`,
      env: {
        PORT: String(port),
        DATABASE_URL: testDatabaseUrl(),
        OPENAI_API_KEY: TEST_OPENAI_KEY,
        OPENAI_BASE_URL: `${fakeOpenai}/v1`,
        ACCESS_KEY: TEST_ACCESS_KEY,
      },
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ];
}
