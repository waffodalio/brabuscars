import type { RequestHandler } from "express";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";

/**
 * Garage register and invoicing exist only outside showcase mode
 * (`SHOWCASE_MODE=true`): there, their routes answer 404 as if they did not
 * exist. The code and the tables stay, so turning the mode off brings
 * everything back.
 */
export const garageOnly: RequestHandler = (req, _res, next) => {
  if (env.SHOWCASE_MODE) {
    next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
    return;
  }
  next();
};
