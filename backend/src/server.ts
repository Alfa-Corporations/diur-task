import { app } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./shared/db.js";

/** Implementa la operación local denominada server. */
const server = app.listen(env.PORT, () => {
  console.info(`DIUR TASK API listening on port ${env.PORT}`);
});

/** Cierra el servidor HTTP de forma controlada ante una señal de proceso. */
const shutdown = async (signal: string) => {
  console.info(`${signal} received; shutting down`);
  server.close(async (error) => {
    await pool.end();
    if (error) {
      console.error("HTTP server shutdown failed", error);
      process.exitCode = 1;
    }
  });
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
