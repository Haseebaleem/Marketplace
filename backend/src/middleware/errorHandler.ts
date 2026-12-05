import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "../generated/prisma/client.js";
import multer from "multer";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/errors.js";

const MULTER_MESSAGES: Partial<Record<multer.MulterError["code"], string>> = {
  LIMIT_FILE_SIZE: "Each image must be 5 MB or smaller",
  LIMIT_FILE_COUNT: "Too many files — at most 5 images per request",
  LIMIT_UNEXPECTED_FILE: "Unexpected file field",
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message ?? "Validation failed",
      code: "VALIDATION_ERROR",
      details: err.issues.map((issue) => ({
        field: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      error: MULTER_MESSAGES[err.code] ?? err.message,
      code: "VALIDATION_ERROR",
      details: [{ field: err.field ?? "images", message: MULTER_MESSAGES[err.code] ?? err.message }],
    });
    return;
  }

  // Malformed JSON body from express.json().
  if (
    err instanceof SyntaxError &&
    (err as SyntaxError & { type?: string }).type === "entity.parse.failed"
  ) {
    res.status(400).json({ error: "Malformed JSON body", code: "VALIDATION_ERROR" });
    return;
  }
  if ((err as { type?: string }).type === "entity.too.large") {
    res.status(413).json({ error: "Request body too large", code: "VALIDATION_ERROR" });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") {
      res.status(404).json({ error: "Resource not found", code: "NOT_FOUND" });
      return;
    }
    if (err.code === "P2002") {
      res.status(409).json({ error: "That value is already taken", code: "CONFLICT" });
      return;
    }
  }

  logger.error("Unhandled error", {
    err: err instanceof Error ? err.stack : err,
    path: req.path,
    method: req.method,
  });

  res.status(500).json({
    error: "Internal server error",
    code: "INTERNAL_ERROR",
  });
};

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.path}`,
    code: "NOT_FOUND",
  });
};
