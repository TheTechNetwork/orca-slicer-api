import { beforeAll, afterAll } from "vitest";
import supertest, { Test } from "supertest";
import { Server } from "http";
import type TestAgent from "supertest/lib/agent";
import { loadEnvFile } from "process";
import { configureApp } from "../../src/app";
import { initializeProfileIndex } from "../../src/routes/profiles/inheritance.service";

try {
  loadEnvFile();
} catch {
  // Expected everywhere the config comes from the environment instead of a
  // file -- CI, Docker, `./test_e2e.sh`. It was warning once per test file,
  // which is a dozen lines of nothing on every green run.
}

// The system-profile index needs a slicer install; unit runs have none.
if (process.env.ORCASLICER_RESOURCES_PATH) {
  await initializeProfileIndex();
}
const app = configureApp();

let server: Server;
let request: TestAgent<Test>;

beforeAll(async () => {
  server = app.listen(0);
  request = supertest(app);
});

afterAll(async () => {
  server.close();
});

export { request };
