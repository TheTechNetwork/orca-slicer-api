import swaggerUi from "swagger-ui-express";
import { initializeProfileIndex } from "./routes/profiles/inheritance.service";
import { configureApp } from "./app";

const app = configureApp();

const port = process.env.PORT || 3000;

if (process.env.NODE_ENV !== "production") {
  import("../swagger.json", { with: { type: "json" } })
    .then((swaggerDocument) => {
      app.use(
        "/api-docs",
        swaggerUi.serve,
        swaggerUi.setup(swaggerDocument.default),
      );
    })
    .catch((err) => {
      console.error("Failed to load swagger.json:", err);
    });
}

// Importing this module must not bind a port under test. The e2e setup calls
// `configureApp()` and does its own `listen(0)`, and the unit tests re-import
// through `vi.resetModules()` -- so the module-level listen raced its own
// earlier instances for port 3000 and printed "App listening" once per import.
if (process.env.NODE_ENV !== "test") {
  // The system-profile index backs name lookups and resolveInheritance; the
  // upload-based slice path Bambuddy uses does not need it, so a failure here
  // is logged instead of stopping the server.
  initializeProfileIndex().catch((err) => {
    console.warn("System profile index unavailable:", err?.message ?? err);
  });
  app.listen(port, () => {
    console.log(`App listening on port ${port}`);
  });
}
