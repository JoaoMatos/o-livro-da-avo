# Deploy

The app runs on any host that runs a container image and provides a PostgreSQL database. Nothing in it depends on a particular host: everything it needs is in the `Dockerfile` and in the variables below.

## Build the image

```bash
docker build --tag app .
```

The image installs from `pnpm-lock.yaml` with the pnpm version pinned in `package.json`, builds the app and keeps only the runtime dependencies. Building needs no database and no variables. The image runs as an unprivileged user and contains the migrations in `drizzle/` with the code that applies them.

## Variables

Set them in the host, never in the image or in Git. `.env.example` lists the same names.

| Variable | Value |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string: `postgres://user:password@host:5432/database` |
| `OPENAI_API_KEY` | OpenAI key that pays for the translations. Give it a monthly budget in OpenAI's settings |
| `ACCESS_KEY` | The secret of the personal link, 24 to 128 letters, digits, `-` or `_`. Create it with `openssl rand -hex 24`. Changing it stops the old link and the app installed from it |
| `PORT` | Port the server listens on. Most hosts set it; the image defaults to `3000` |

## Release

On every release, in this order:

1. Build the image of the new version.
2. Apply the migrations from that image, in a one-off container with the same variables:

   ```bash
   docker run --rm --env DATABASE_URL app pnpm db:migrate
   ```

   It applies only the migrations that have not run yet, so repeating it is safe. If it fails, do not start the new version: fix the cause and run it again. Never reset or drop the database to get past an error.

3. Start the new version. The default command of the image is the production server, listening on `PORT` on every interface:

   ```bash
   docker run --env DATABASE_URL --env PORT=3000 --publish 3000:3000 app
   ```

The migration runs while the previous version may still be serving. Keep each migration compatible with the code before it: add a column before the code uses it, and drop it one release after the code stops using it.

## Check it

| Route | Answers | Use it as |
|---|---|---|
| `GET /api/health` | `200` while the process is up. It never touches the database | Liveness check |
| `GET /api/ready` | `200` when the database answers, `503` when it does not | Readiness check: send traffic only after a `200` |

Neither route shows configuration or error details. The server logs one JSON object per line on standard output, with a request id.

## After the first release

Open `https://<address>/?chave=<ACCESS_KEY>` on the phone and install it from there; the steps are in the [README](../../README.md#put-it-on-the-phone). The address must be `https`, or the phone does not give the app its camera.
