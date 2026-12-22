import { z } from "zod";

/** Body of `POST /analytics/pageview`: the front-end pathname only (no query string). */
export const pageViewSchema = z
  .object({
    path: z
      .string()
      .max(255)
      .regex(/^\/[A-Za-z0-9\-._~/]*$/, "must be a plain pathname"),
  })
  .strict();

/** Actions a visitor can take that are worth counting (fixed list: nothing free-form is stored). */
export const SITE_EVENT_NAMES = ["call", "share", "directions", "reserve_open", "compare_add"] as const;
export type SiteEventName = (typeof SITE_EVENT_NAMES)[number];

const pathname = z
  .string()
  .max(255)
  .regex(/^\/[A-Za-z0-9\-._~/]*$/, "must be a plain pathname");

/** Body of `POST /analytics/duration`: seconds the page stayed in view (capped by the service). */
export const pageDurationSchema = z
  .object({ path: pathname, seconds: z.number().int().min(0).max(86_400) })
  .strict();

/** Body of `POST /analytics/event`: one named action, on the page where it happened. */
export const siteEventSchema = z
  .object({ name: z.enum(SITE_EVENT_NAMES), path: pathname })
  .strict();

export const ANALYTICS_PERIODS = [7, 30, 90] as const;

export const analyticsSummaryQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .int()
      .refine(
        (value) => (ANALYTICS_PERIODS as readonly number[]).includes(value),
        { message: `days must be one of ${ANALYTICS_PERIODS.join(", ")}` },
      )
      .default(30),
  })
  .strict();

export type PageDurationDto = z.infer<typeof pageDurationSchema>;
export type SiteEventDto = z.infer<typeof siteEventSchema>;
export type PageViewDto = z.infer<typeof pageViewSchema>;
export type AnalyticsSummaryQuery = z.infer<typeof analyticsSummaryQuerySchema>;
