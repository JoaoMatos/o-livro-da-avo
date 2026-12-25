# livro-da-avo

Point a phone at a text in an English book and read it in Portuguese. Made for a grandmother who was given a book of Lisbon photographs in the wrong language.

Built with Next.js, React, TypeScript, PostgreSQL, Drizzle, Zod and Tailwind CSS.

## Run it locally

You need Node.js 24 or newer, pnpm and Docker (Docker Desktop, or Docker Engine with Colima).

```bash
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

Add your OpenAI key to `.env.local` as `OPENAI_API_KEY=...` before `pnpm dev`. Open the personal link that `pnpm setup:local` prints: the app does not open without it. On a computer it uses the webcam. A phone only gives the camera to an `https` address, so to try it on one the app has to be deployed.

`pnpm setup:local` creates `.env.local`, starts a PostgreSQL container that belongs to this project only, and applies the database migrations. It prints the address of the app. You can run it again at any time; it keeps your data.

## What it does

1. The app opens straight on the camera, with a frame.
2. When there is text inside the frame, it takes the photo by itself. After 6 seconds without one, it offers a button.
3. The server sends the photo to OpenAI's `gpt-6-luna`, which reads and translates it in one step.
4. The translation fills the screen in large letters, with one button to read another text.

It has no accounts and stores no photo and no text. Two things protect the OpenAI credit: the app only opens with a personal link, and it stops at 300 translations a day (`DAILY_LIMIT` in `lib/reading/usage.ts`).

## Put it on the phone

1. Deploy it (see [Production](#production)) and make the personal link: `https://<address>/?chave=<ACCESS_KEY>`.
2. Open the link on the phone: in Safari on an iPhone, in Chrome on Android.
3. iPhone: Share, then "Adicionar ao ecrã principal". Android: menu, then "Adicionar ao ecrã principal" or "Instalar app".
4. Open it from the new icon and allow the camera.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm check` | Lint, type check, unit tests and production build |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Browser tests against a production build and a separate test database. Install the browser once with `pnpm exec playwright install chromium` |
| `pnpm evidence` | Shows that the app works: walks its main flow in a browser, against the test database, and saves a screenshot of each step and a trace in `evidence/` (ignored by Git) |
| `pnpm db:generate` | Create a migration after editing `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `pnpm build`, `pnpm start` | Production build and server |

## Production

The app needs from its host a PostgreSQL database in `DATABASE_URL`, an OpenAI key in `OPENAI_API_KEY`, the secret of the personal link in `ACCESS_KEY`, and a `PORT` to listen on (most hosts set it). On each release, run `pnpm db:migrate` before starting the new version with `pnpm start`.

- `GET /api/health` answers `200` when the process is up. It never touches the database.
- `GET /api/ready` answers `200` when the database is reachable and `503` when it is not.

Building does not need a database. The `Dockerfile` builds a production image that runs on any host that runs containers; [docs/deploy/README.md](docs/deploy/README.md) explains the variables, the release order and the checks.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: it installs from the lockfile, runs `pnpm check`, starts PostgreSQL with `pnpm setup:local` and runs `pnpm test:e2e`. It needs no secrets and deploys nothing. When the browser tests fail, the Playwright report is attached to the run.

## Working with coding agents

`AGENTS.md` describes the project for coding agents: commands, where things are, and the rules the code enforces. The guides in `docs/` cover the usual next steps.

`stamp.json` records the generator version and options that created this project. It is only a record; the app does not read it.
