import type { ErrorCode } from "@marketplace/shared";

export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details: ErrorDetail[] | undefined;

  constructor(
    message: string,
    code: ErrorCode,
    statusCode: number,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(message, "VALIDATION_ERROR", 400, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, "UNAUTHORIZED", 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access denied") {
    super(message, "FORBIDDEN", 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, "NOT_FOUND", 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, "CONFLICT", 409);
  }
}

export class SuspendedAccountError extends AppError {
  constructor(message = "Your account has been suspended") {
    super(message, "SUSPENDED_ACCOUNT", 403);
  }
}

export class InsufficientStockError extends AppError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(message, "INSUFFICIENT_STOCK", 409, details);
  }
}

export class InvalidTransitionError extends AppError {
  constructor(message: string) {
    super(message, "INVALID_TRANSITION", 409);
  }
}

export class PaymentDeclinedError extends AppError {
  constructor(message = "Payment was declined") {
    super(message, "PAYMENT_DECLINED", 402);
  }
}

/** The payment provider could not be reached or answered with an error. */
export class PaymentGatewayError extends AppError {
  constructor(message = "The payment service is unavailable. Please try again in a moment.") {
    super(message, "PAYMENT_GATEWAY_ERROR", 502);
  }
}

/** Sellers must confirm their identity through Nafath before selling. */
export class IdentityVerificationRequiredError extends AppError {
  constructor(message = "Verify your identity with Nafath before listing products") {
    super(message, "IDENTITY_VERIFICATION_REQUIRED", 403);
  }
}
