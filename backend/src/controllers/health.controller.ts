import type { RequestHandler } from "express";
import { prisma } from "../config/prisma.js";
import { redisStatus } from "../config/redis.js";

export const health: RequestHandler = async (_req, res) => {
  let dbConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "degraded",
    dbConnected,
    // Redis is optional (the cache falls back to memory), so it doesn't affect the status.
    redis: await redisStatus(),
    timestamp: new Date().toISOString(),
  });
};
