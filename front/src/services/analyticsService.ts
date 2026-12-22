import { apiClient } from "./apiClient";
import type { ApiSuccess } from "@/types/api";
import type { AnalyticsPeriod, AnalyticsSummary, SiteEventName } from "@/types/analytics";

/** `trackPageView` is public (kept only with the consent cookie); `summary` is admin-only. */
export const analyticsService = {
  async trackPageView(path: string): Promise<void> {
    await apiClient.post<void>("/analytics/pageview", { path });
  },

  /** Seconds the page stayed in view; `keepalive` lets it leave while the page closes. */
  async trackDuration(path: string, seconds: number): Promise<void> {
    await apiClient.post<void>("/analytics/duration", { path, seconds }, { keepalive: true });
  },

  /** A named action of the visitor (see `SiteEventName`), on the page `path`. */
  async trackEvent(name: SiteEventName, path: string): Promise<void> {
    await apiClient.post<void>("/analytics/event", { name, path });
  },

  async summary(days: AnalyticsPeriod): Promise<AnalyticsSummary> {
    const response = await apiClient.get<ApiSuccess<AnalyticsSummary>>(
      `/analytics/summary?days=${days}`,
    );
    return response.data;
  },
};
