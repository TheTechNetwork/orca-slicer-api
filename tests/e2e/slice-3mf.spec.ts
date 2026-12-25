import { describe, expect, it } from "vitest";
import { fixtureVersion, request } from "./setup";
import fs from "fs";
import path from "path";

describe("3MF Slicing", () => {
  const orcaSlicerVersion = fixtureVersion;

  describe("Bambulab Settings", () => {
    it("should slice file successfully with correct settings", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube.3mf")
        .expect(200)
        .expect("Content-Type", /octet-stream/);
    });

    it("should return correct meta data headers", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const response = await request
        .post("/slice")
        .attach("file", fileBuffer, "Cube.3mf")
        .expect(200)
        .expect("x-print-time-seconds", /[0-9]+/)
        .expect("x-filament-used-g", /[0-9.]+/)
        .expect("x-filament-used-mm", /[0-9.]+/);

      const printTime = Number(response.headers["x-print-time-seconds"]);
      const filamentUsedG = Number(response.headers["x-filament-used-g"]);
      const filamentUsedMm = Number(response.headers["x-filament-used-mm"]);

      expect(printTime).toBeGreaterThan(0);
      expect(filamentUsedG).toBeGreaterThan(0);
      expect(filamentUsedMm).toBeGreaterThan(0);
    });

    it("should slice file successfully with uploaded profiles", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const printerPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/printer.json`,
      );
      const printerBuffer = fs.readFileSync(printerPath);

      const presetPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/process.json`,
      );
      const presetBuffer = fs.readFileSync(presetPath);

      const filamentPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/filament.json`,
      );
      const filamentBuffer = fs.readFileSync(filamentPath);

      await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube.3mf")
        .attach("printerProfile", printerBuffer, "printer.json")
        .attach("presetProfile", presetBuffer, "process.json")
        .attach("filamentProfile", filamentBuffer, "filament.json")
        .expect(200)
        .expect("Content-Type", /octet-stream/);
    });

    it("should return correct meta data headers with uploaded profiles", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const printerPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/printer.json`,
      );
      const printerBuffer = fs.readFileSync(printerPath);

      const presetPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/process.json`,
      );
      const presetBuffer = fs.readFileSync(presetPath);

      const filamentPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/filament.json`,
      );
      const filamentBuffer = fs.readFileSync(filamentPath);

      const response = await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube.3mf")
        .attach("printerProfile", printerBuffer, "printer.json")
        .attach("presetProfile", presetBuffer, "process.json")
        .attach("filamentProfile", filamentBuffer, "filament.json")
        .expect(200)
        .expect("x-print-time-seconds", /[0-9]+/)
        .expect("x-filament-used-g", /[0-9.]+/)
        .expect("x-filament-used-mm", /[0-9.]+/);

      const printTime = Number(response.headers["x-print-time-seconds"]);
      const filamentUsedG = Number(response.headers["x-filament-used-g"]);
      const filamentUsedMm = Number(response.headers["x-filament-used-mm"]);

      expect(printTime).toBeGreaterThan(0);
      expect(filamentUsedG).toBeGreaterThan(0);
      expect(filamentUsedMm).toBeGreaterThan(0);
    });

    // The resolver always follows `inherits` through the bundled BBL and
    // OrcaFilamentLibrary profiles, whatever resolveProfileInheritance says.
    for (const flag of [undefined, "false", "true"]) {
      it(`should slice with inherited profiles (resolveProfileInheritance: ${flag})`, async () => {
        const input = (name: string) =>
          fs.readFileSync(path.join(__dirname, "../files/input", name));
        const profile = (name: string) =>
          input(`${orcaSlicerVersion}/inheritance/${name}`);

        const slice = request.post("/slice");
        if (flag) slice.field("resolveProfileInheritance", flag);
        const response = await slice
          // BambuStudio defaults to the Cool Plate, which refuses this ASA.
          .field("bedType", "Textured PEI Plate")
          .attach("file", input("Cube.3mf"), "Cube.3mf")
          .attach("printerProfile", profile("printer.json"), "printer.json")
          .attach("presetProfile", profile("process.json"), "process.json")
          .attach("filamentProfile", profile("filament.json"), "filament.json");
        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toMatch(/octet-stream/);
      });
    }
  });

  describe("None Bambulab Settings", () => {
    it("should slice file successfully with correct settings", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube-MegaS.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube.3mf")
        .expect(200)
        .expect("Content-Type", /octet-stream/);
    });

    it("should return correct meta data headers", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube-MegaS.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const response = await request
        .post("/slice")
        .attach("file", fileBuffer, "Cube-MegaS.3mf")
        .expect(200)
        .expect("x-print-time-seconds", /[0-9]+/)
        .expect("x-filament-used-g", /[0-9.]+/)
        .expect("x-filament-used-mm", /[0-9.]+/);

      const printTime = Number(response.headers["x-print-time-seconds"]);
      const filamentUsedG = Number(response.headers["x-filament-used-g"]);
      const filamentUsedMm = Number(response.headers["x-filament-used-mm"]);

      expect(printTime).toBeGreaterThan(0);
      expect(filamentUsedG).toBeGreaterThan(0);
      expect(filamentUsedMm).toBeGreaterThan(0);
    });

    it("should slice file successfully with uploaded profiles", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube-MegaS.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const printerPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/megas-printer.json`,
      );
      const printerBuffer = fs.readFileSync(printerPath);

      const presetPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/megas-process.json`,
      );
      const presetBuffer = fs.readFileSync(presetPath);

      const filamentPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/filament.json`,
      );
      const filamentBuffer = fs.readFileSync(filamentPath);

      await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube-MegaS.3mf")
        .attach("printerProfile", printerBuffer, "printer.json")
        .attach("presetProfile", presetBuffer, "process.json")
        .attach("filamentProfile", filamentBuffer, "filament.json")
        .expect(200)
        .expect("Content-Type", /octet-stream/);
    });

    it("should return correct meta data headers with uploaded profiles", async () => {
      const filePath = path.join(__dirname, "../files/input/Cube-MegaS.3mf");
      const fileBuffer = fs.readFileSync(filePath);

      const printerPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/megas-printer.json`,
      );
      const printerBuffer = fs.readFileSync(printerPath);

      const presetPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/megas-process.json`,
      );
      const presetBuffer = fs.readFileSync(presetPath);

      const filamentPath = path.join(
        __dirname,
        `../files/input/${orcaSlicerVersion}/full/filament.json`,
      );
      const filamentBuffer = fs.readFileSync(filamentPath);

      const response = await request
        .post("/slice")
        .responseType("blob")
        .attach("file", fileBuffer, "Cube-MegaS.3mf")
        .attach("printerProfile", printerBuffer, "printer.json")
        .attach("presetProfile", presetBuffer, "process.json")
        .attach("filamentProfile", filamentBuffer, "filament.json")
        .expect(200)
        .expect("x-print-time-seconds", /[0-9]+/)
        .expect("x-filament-used-g", /[0-9.]+/)
        .expect("x-filament-used-mm", /[0-9.]+/);

      const printTime = Number(response.headers["x-print-time-seconds"]);
      const filamentUsedG = Number(response.headers["x-filament-used-g"]);
      const filamentUsedMm = Number(response.headers["x-filament-used-mm"]);

      expect(printTime).toBeGreaterThan(0);
      expect(filamentUsedG).toBeGreaterThan(0);
      expect(filamentUsedMm).toBeGreaterThan(0);
    });

    // The resolver always follows `inherits` through the bundled BBL and
    // OrcaFilamentLibrary profiles, whatever resolveProfileInheritance says.
    for (const flag of [undefined, "false", "true"]) {
      it(`should fail on inherited profiles of a vendor that is not bundled (resolveProfileInheritance: ${flag})`, async () => {
        const input = (name: string) =>
          fs.readFileSync(path.join(__dirname, "../files/input", name));
        const profile = (name: string) =>
          input(`${orcaSlicerVersion}/inheritance/${name}`);

        const slice = request.post("/slice");
        if (flag) slice.field("resolveProfileInheritance", flag);
        const response = await slice
          // BambuStudio defaults to the Cool Plate, which refuses this ASA.
          .field("bedType", "Textured PEI Plate")
          .attach("file", input("Cube-MegaS.3mf"), "Cube-MegaS.3mf")
          .attach("printerProfile", profile("megas-printer.json"), "printer.json")
          .attach("presetProfile", profile("megas-process.json"), "process.json")
          .attach("filamentProfile", profile("filament.json"), "filament.json");
        // No Anycubic profiles are bundled, so the parents stay unresolved.
        expect(response.status).toBe(500);
        expect(response.body.message).toMatch(
          /^Slicing failed with error from slicer: /,
        );
      });
    }
  });
});
