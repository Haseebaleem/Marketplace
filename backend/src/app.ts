import express from "express";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import { corsOrigins, env } from "./config/env.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { apiRouter, healthRoutes } from "./routes/index.js";
import { invalidateCatalogOnWrite } from "./utils/cache.js";
import { UPLOADS_ROOT } from "./utils/images.js";

export const createApp = () => {
  const app = express();

  // Number of proxy hops in front of the API, so req.ip is the real client.
  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use(
    helmet({
      // Product images and logos are loaded by the frontend from a different
      // origin (localhost:3000 → :4000). Helmet's default "same-origin" CORP
      // header makes browsers refuse them, so allow cross-origin reads.
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // Reject without throwing: a thrown error here became a 500.
        callback(null, false);
      },
      credentials: true,
    }),
  );
  // gzip JSON and text responses (catalogue pages are 10-60 KB of JSON).
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(requestLogger);

  // Static uploads (dev convenience — production should serve via CDN/object storage).
  app.use(
    "/uploads",
    express.static(UPLOADS_ROOT, {
      fallthrough: true,
      // File names are random UUIDs and never reused, so they can be cached for good.
      maxAge: "30d",
      immutable: true,
      // Disable directory listings and dotfile access.
      dotfiles: "deny",
      index: false,
      setHeaders: (res) => {
        // Served files are images only: never let a browser run them as a page.
        res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; sandbox");
      },
    }),
  );

  app.use("/health", healthRoutes);
  app.use("/api/v1", apiRateLimiter, invalidateCatalogOnWrite, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
