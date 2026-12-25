import { beforeAll, afterAll } from "vitest";
import supertest, { Test } from "supertest";
import { Server } from "http";
import fs from "fs";
import path from "path";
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

// The system-profile index needs a slicer that ships its profiles as JSON.
// OrcaSlicer 2.5+ and BambuStudio do not, and the server starts without the
// index then (src/index.ts); slicing does not use it.
if (process.env.ORCASLICER_RESOURCES_PATH) {
  await initializeProfileIndex().catch((err) => {
    console.warn("System profile index unavailable:", err?.message ?? err);
  });
}

/**
 * Folder under tests/files/input with the profile set to use: the newest one
 * that is not newer than the slicer. A slicer update is then tested with the
 * profiles users already have, and needs no new fixture folder.
 */
export const fixtureVersion = (() => {
  const parts = (v: string) => v.split(".").map(Number);
  const compare = (a: string, b: string) => {
    const [x, y] = [parts(a), parts(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  };
  const wanted = process.env.ORCASLICER_VERSION || "2.3.0";
  const usable = fs
    .readdirSync(path.join(__dirname, "../files/input"))
    .filter((name) => /^\d+\.\d+\.\d+$/.test(name))
    .filter((name) => compare(name, wanted) <= 0)
    .sort(compare);
  if (usable.length === 0) throw new Error(`No fixtures for ${wanted}`);
  return usable[usable.length - 1];
})();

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
