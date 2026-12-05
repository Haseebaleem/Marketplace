// Vercel Function: the whole API runs as this one function (see vercel.json,
// which rewrites every path here). `npm run vercel-build` compiles src/ to
// dist/ first. Background jobs don't run on a timer here: Vercel Cron calls
// GET /api/v1/internal/jobs instead.
import { createApp } from "../dist/app.js";
import { connectRedis } from "../dist/config/redis.js";

// Waits at most a second, so the first requests already use the cache.
await connectRedis();

export default createApp();
