import { describe, expect, it } from "vitest";
import path from "path";
import { resolveWithin, safeFileName } from "../../src/utils/safe-path";

describe("resolveWithin", () => {
  const base = path.resolve("/tmp/base");

  it("resolves paths inside the base", () => {
    expect(resolveWithin(base, "a", "b.json")).toBe(path.join(base, "a", "b.json"));
    expect(resolveWithin(base)).toBe(base);
  });

  it.each([["../etc/passwd"], ["a/../../x"], ["/etc/passwd"]])("refuses %s", (p) => {
    expect(() => resolveWithin(base, p)).toThrow(expect.objectContaining({ status: 400 }));
  });

  it("refuses a sibling that shares the base as a prefix", () => {
    expect(() => resolveWithin(base, "../base-other/x")).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe("safeFileName", () => {
  it.each([
    ["model.stl", "model.stl"],
    ["../../config/evil.stl", "evil.stl"],
    ["..\\..\\win\\evil.3mf", "evil.3mf"],
  ])("%s -> %s", (input, expected) => {
    expect(safeFileName(input)).toBe(expected);
  });

  it.each([[""], ["."], [".."]])("refuses %j", (input) => {
    expect(() => safeFileName(input)).toThrow(expect.objectContaining({ status: 400 }));
  });
});
