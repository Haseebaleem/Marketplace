import type { RequestHandler } from "express";
import { sellerMustVerify } from "../services/nafath.service.js";
import { IdentityVerificationRequiredError } from "../utils/errors.js";
import { currentUser } from "../utils/http.js";

/**
 * KSA marketplaces must know who their sellers are: a seller lists products
 * only after Nafath has confirmed their identity (unless NAFATH_MODE=off).
 * Runs before uploads, so nothing is written for a refused request.
 */
export const requireVerifiedSeller: RequestHandler = async (req, _res, next) => {
  if (await sellerMustVerify(currentUser(req).id)) {
    next(new IdentityVerificationRequiredError());
    return;
  }
  next();
};
