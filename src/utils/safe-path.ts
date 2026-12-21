import path from "path";
import { AppError } from "../middleware/error";

/**
 * Resolve `parts` under `base` and refuse anything that lands outside it.
 *
 * Every file-system path built from request data goes through here, so a
 * name that slipped past a caller's own validation (or a future caller
 * that forgot to validate) still cannot reach another directory.
 */
export function resolveWithin(base: string, ...parts: string[]): string {
  const root = path.resolve(base);
  const resolved = path.resolve(root, ...parts);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new AppError(400, "Path escapes its directory");
  }
  return resolved;
}

/**
 * A client-supplied upload name reduced to a plain file name: no directory
 * parts, and never empty, `.` or `..`.
 */
export function safeFileName(name: string): string {
  const base = path.basename(name.replace(/\\/g, "/"));
  if (!base || base === "." || base === "..") {
    throw new AppError(400, "Invalid file name");
  }
  return base;
}
