import { prepareCameraVideos } from "./camera";
import { queryTestDatabase } from "./db";
import { prepareTestDatabase } from "./test-database";

export default async function globalSetup(): Promise<void> {
  await prepareTestDatabase();
  // Many runs on the same day must not add up to the daily limit.
  await queryTestDatabase("delete from translation_days");
  await prepareCameraVideos();
}
