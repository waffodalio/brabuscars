import { Router } from "express";
import { analyticsController } from "../controllers/analytics.controller";
import { adminOnly } from "../middlewares/authenticate";
import { analyticsRateLimiter } from "../middlewares/rateLimit";

/**
 * `/api/analytics`
 *   POST /pageview   record a page view (public; kept only with the consent
 *                    cookie `chcars_visitor_id`; own rate limit, CSRF-exempt)
 *   POST /duration   seconds spent on a page (same consent rule)
 *   POST /event      a named action: call, share… (same consent rule)
 *   GET  /summary    ?days=7|30|90 — audience, engagement and catalogue report — admin
 */
export const analyticsRouter = Router();

analyticsRouter.post("/pageview", analyticsRateLimiter, analyticsController.pageView);
analyticsRouter.post("/duration", analyticsRateLimiter, analyticsController.duration);
analyticsRouter.post("/event", analyticsRateLimiter, analyticsController.event);
analyticsRouter.get("/summary", ...adminOnly, analyticsController.summary);
