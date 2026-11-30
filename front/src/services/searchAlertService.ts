import { apiClient } from "./apiClient";
import type { ApiSuccess } from "@/types/api";
import type { SearchAlert, SearchAlertCriteria } from "@/types/searchAlert";
import type { Locale } from "@/i18n/locales";

/** Access to `/alerts`: the signed-in customer's saved searches. */
export const searchAlertService = {
  async list(): Promise<SearchAlert[]> {
    const response = await apiClient.get<ApiSuccess<SearchAlert[]>>("/alerts");
    return response.data;
  },

  async create(criteria: SearchAlertCriteria, locale: Locale): Promise<SearchAlert> {
    const response = await apiClient.post<ApiSuccess<SearchAlert>>("/alerts", { ...criteria, locale });
    return response.data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete<void>(`/alerts/${id}`);
  },
};
