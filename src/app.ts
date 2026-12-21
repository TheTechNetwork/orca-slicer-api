import express from "express";
import { errorHandler } from "./middleware/error";
import health from "./routes/health/route";
import profiles from "./routes/profiles/route";
import asyncSlicing from "./routes/slicing/async.route";
import slicing from "./routes/slicing/route";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

function corsOrigins(): string[] | false {
  const list = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return list.length > 0 ? list : false;
}

// Slicing is CPU- and disk-heavy. SLICE_RATE_LIMIT is requests per minute
// per client (default 120); 0 turns the limit off.
function sliceLimiter() {
  const limit = Number(process.env.SLICE_RATE_LIMIT ?? 120);
  return rateLimit({
    windowMs: 60_000,
    limit: Number.isFinite(limit) && limit > 0 ? limit : 0,
    skip: () => !(Number.isFinite(limit) && limit > 0),
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
}

export const configureApp = () => {
  const app = express();

  app.use(
    cors({
      // fork: no cross-origin access unless CORS_ORIGINS lists origins
      // (comma-separated). Bambuddy calls the sidecar server-to-server.
      origin: corsOrigins(),
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      exposedHeaders: [
        "Content-Disposition",
        "ETag",
        "Last-Modified",
        "Content-Length",
        "X-Filament-Used-G",
        "X-Filament-Used-Mm",
        "X-Print-Time-Seconds",
      ],
    }),
  );

  app.use(express.json());

  app.use("/health", health);
  app.use("/profiles", profiles);
  app.use("/slice", sliceLimiter(), slicing);
  app.use("/slice-async", sliceLimiter(), asyncSlicing);

  app.use(errorHandler);

  return app;
};
