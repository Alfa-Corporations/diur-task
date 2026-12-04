import { app } from "./app.js";
import { env } from "./config/env.js";
import { database } from "./shared/db.js";
import { initModels } from "./models/init-models.js";

const start = async () => {
  try {
    await database.authenticate();
    console.info("PostgreSQL authentication successful.");
    initModels();
    await database.sync({ force: false });
    console.info(
      `Sequelize synchronization successful: ${Object.keys(database.models).length} models registered; existing tables were preserved.`,
    );
  } catch (error) {
    console.error("Database connection or synchronization failed; server will not start", error);
    await database.close();
    process.exitCode = 1;
    return;
  }

  const server = app.listen(env.PORT, () => {
    console.info(`DIUR TASK API listening on port ${env.PORT}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`${signal} received; shutting down`);
    server.close(async (error) => {
      const alreadyClosed =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ERR_SERVER_NOT_RUNNING";
      if (error && !alreadyClosed) {
        console.error("HTTP server shutdown failed", error);
        process.exitCode = 1;
      }
      try {
        await database.close();
      } catch (closeError) {
        console.error("Database shutdown failed", closeError);
        process.exitCode = 1;
      }
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
};

await start();
