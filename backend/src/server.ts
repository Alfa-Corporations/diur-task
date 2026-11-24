import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./shared/prisma.js";

const server = app.listen(env.PORT, () => {
  console.info(`DIUR TASK API listening on port ${env.PORT}`);
});

const shutdown = async (signal: string) => {
  console.info(`${signal} received; shutting down`);
  server.close(async (error) => {
    await prisma.$disconnect();
    if (error) {
      console.error("HTTP server shutdown failed", error);
      process.exitCode = 1;
    }
  });
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
