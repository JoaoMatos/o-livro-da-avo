# Deploy to Railway

**In production since 25 December 2026**, in the Railway project `livro-da-avo`; its address is in the service settings there. It was deployed with `.railway/railway.ts`, the Railway CLI 5.91.2 and the `railway` package 3.26.0.

Everything the app needs in production is host-neutral and described in [README.md](README.md): the `Dockerfile`, the variables, the release order and the checks. This page only adds what is specific to Railway. Nothing here deploys anything; deploy only when you decide to.

## What `.railway/railway.ts` declares

| Setting | Value | Effect |
|---|---|---|
| Build | `builder: "DOCKERFILE"`, `dockerfilePath: "Dockerfile"` | Railway builds the same image as `docker build` |
| Pre-deploy command | `pnpm db:migrate` | Runs in a separate container from the new image, before the new version starts. If it fails, Railway does not retry it and the new version is not deployed |
| Healthcheck | `/api/ready` | The new version gets traffic only after this answers `200`. Railway waits up to 300 seconds by default |
| Database | `postgres("postgres")` | A PostgreSQL service named `postgres` in the same project |
| Region | `europe-west4-drams3a` | The app and its database run in Amsterdam, the closest region to Portugal |
| Variables | `managed: false` | The file sets no variables. You set them in Railway, so no value ever lands in Git |

The file exports `partial`, so applying it only creates, changes or deletes the resources it declares. Anything else in the Railway environment is left alone.

Railway's older configuration files, `railway.json` and `railway.toml`, are deprecated: new services cannot use them, and Railway stops reading them on 1 January 2027. That is why this app has none.

## First deploy

1. Install the Railway CLI, then run `railway login` and `railway link` in this folder to choose the project and environment.
2. The package that the CLI uses to read the file, `railway`, is already a development dependency: `pnpm install` is enough.
3. Preview the changes, read them, then apply:

   ```bash
   railway config plan
   railway config apply
   ```

4. In the app service, set the variables listed in [README.md](README.md#variables). Point `DATABASE_URL` at the database with a reference variable, `${{postgres.DATABASE_URL}}`. `OPENAI_API_KEY` and `ACCESS_KEY` are secrets: set them by hand. Railway sets `PORT` itself and runs the healthcheck on it.
5. Give the service its source: connect the Git repository in the service settings, or run `railway up` from this folder.
6. Generate a public domain for the service in its networking settings. It is `https`, which the camera needs.

## Each release

Run `railway up --service livro-da-avo` from a Git checkout or from a copy of the folder without `.env.local`. Outside a Git repository it has not been checked that the CLI leaves that file out, and it holds secrets.

Railway builds the image, runs `pnpm db:migrate` from it, starts the new version and switches traffic once `/api/ready` answers `200`. Keep migrations compatible with the previous version of the code, as [README.md](README.md#release) explains.

## Things to know

- Moving the database to another region stops it for a few minutes. A release at the same time fails, because the migration cannot reach it; run `railway redeploy` afterwards.
- Railway keeps calling the healthcheck after a deploy is live and restarts a replica that keeps failing. Because the healthcheck is `/api/ready`, a database outage makes the app's replicas restart until the database is back. To avoid that, change the healthcheck to `/api/health`, which never touches the database.
- The pre-deploy command has no time limit unless you set Pre-deploy Timeout in the service settings. A migration that waits on a lock holds the deploy until then.
- Healthcheck requests come from the host `healthcheck.railway.app`. The app does not filter by host, so they need no extra setting.
- Railway's own HTTP logs show the address of each request, and the personal link has its key in it. Whoever can see the project in Railway can see the key.
- Other tasks from [README.md](README.md), such as scheduled cleanups, are not in this file. Run them from the same image with Railway's tools if the app has any.

## Sources

- Infrastructure as Code: https://docs.railway.com/infrastructure-as-code
- Infrastructure as Code reference: https://docs.railway.com/infrastructure-as-code/reference
- Pre-deploy command: https://docs.railway.com/deployments/pre-deploy-command
- Healthchecks: https://docs.railway.com/deployments/healthchecks
