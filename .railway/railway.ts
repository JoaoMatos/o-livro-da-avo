/**
 * Railway configuration for this app: one service built from the
 * `Dockerfile`, with its own PostgreSQL. Read by the Railway CLI
 * (`railway config plan`, `railway config apply`), never by the app.
 *
 * See docs/deploy/railway.md.
 */
import { defineRailway, postgres, project, service } from "railway/iac";

/**
 * This file manages only the resources it declares, so applying it never
 * deletes anything else in the Railway environment.
 */
export const partial = "livro-da-avo";

/** Amsterdam: the closest region to the reader, who is in Portugal. */
const REGION = "europe-west4-drams3a";

export default defineRailway((ctx) => {
  const database = postgres("postgres", { region: REGION });

  const app = service("livro-da-avo", {
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    // Runs in a separate container from the new image, before it starts. If
    // it fails, the new version is not deployed.
    preDeploy: "pnpm db:migrate",
    // The new version receives traffic only once this answers 200.
    healthcheck: "/api/ready",
    regions: { [REGION]: 1 },
  });

  return project(ctx.projectName ?? "livro-da-avo", {
    // Variables, secrets included, are set in Railway, not in this file.
    variables: { managed: false },
    resources: [app, database],
  });
});
