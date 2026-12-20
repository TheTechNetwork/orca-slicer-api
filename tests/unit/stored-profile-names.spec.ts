import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sliceModel } from "../../src/routes/slicing/slicing.service";

// A stored profile is saved under a letters-and-digits name
// (profiles/route.ts validateName). A slice request naming one by anything
// else must be refused before the name becomes a path, or `../` could read
// any .json file the process can see.
describe("sliceModel refuses stored-profile names that are not letters and digits", () => {
  let savedPath: string | undefined;

  beforeEach(() => {
    savedPath = process.env.ORCASLICER_PATH;
    // Never reached: the name check fails first.
    process.env.ORCASLICER_PATH = "/bin/false";
  });

  afterEach(() => {
    if (savedPath === undefined) delete process.env.ORCASLICER_PATH;
    else process.env.ORCASLICER_PATH = savedPath;
  });

  const model = () => Buffer.from("solid cube\nendsolid cube\n");

  it.each([
    ["printer", { printer: "../../../etc/passwd" }],
    ["preset", { preset: "..%2Fsecrets" }],
    ["filament", { filament: "../filaments/other" }],
  ])("rejects a traversal in %s", async (_field, settings) => {
    await expect(
      sliceModel(model(), "cube.stl", settings as never),
    ).rejects.toMatchObject({ status: 400 });
  });
});
