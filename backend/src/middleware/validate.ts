import type { RequestHandler } from "express";
import type { z } from "zod";

type Source = "body" | "query" | "params";

/**
 * Validates one part of the request and replaces it with the parsed value
 * (coerced numbers, trimmed strings, defaults).
 */
export const validate = <S extends z.ZodType>(schema: S, source: Source = "body"): RequestHandler => {
  return (req, _res, next) => {
    // Express 5 leaves req.body undefined when no body was sent (DELETE, bare POST).
    const input = source === "body" ? (req.body ?? {}) : req[source];
    const result = schema.safeParse(input);
    if (!result.success) {
      next(result.error);
      return;
    }
    if (source === "body") {
      req.body = result.data;
    } else {
      // req.query / req.params are getters in Express 5: shadow them on the instance.
      Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true, enumerable: true });
    }
    next();
  };
};
