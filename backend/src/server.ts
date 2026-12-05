import { closeRedis, connectRedis } from "./config/redis.js";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { ensureDirs } from "./utils/images.js";
import { startJobs, stopJobs } from "./jobs/scheduler.js";

const main = async () => {
  // Upload directories must exist before the first multipart request lands.
  await ensureDirs();
  // Optional: never blocks startup for more than a second.
  await connectRedis();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}`);
  });

  // Drop clients that trickle headers or bodies (slowloris).
  server.headersTimeout = 20_000;
  server.requestTimeout = 60_000;

  if (env.JOBS_ENABLED) {
    startJobs();
  }

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    stopJobs();
    server.close(async () => {
      await prisma.$disconnect();
      await closeRedis();
      process.exit(0);
    });
    // Don't hang forever on keep-alive sockets.
    setTimeout(() => process.exit(0), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

// Log and exit on anything that escaped every handler: a process in an
// unknown state should be restarted by the supervisor, not keep serving.
process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { err: reason instanceof Error ? reason.stack : reason });
  process.exit(1);
});
process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { err: err.stack });
  process.exit(1);
});

main().catch((err) => {
  logger.error("Failed to start server", {
    err: err instanceof Error ? err.stack : err,
  });
  process.exit(1);
});
