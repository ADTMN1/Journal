"use client";

import { apiGet } from "@/lib/api/client";
import type { AnalyticsSummary } from "@/lib/types";
import { failed, ok, unconfigured, type DataResult } from "@/lib/data/result";

export async function fetchAnalyticsSummary(
  period: "all-time" | "30d" | "90d" | "1y" = "all-time",
): Promise<DataResult<AnalyticsSummary>> {
  const result = await apiGet<AnalyticsSummary>(`/analytics/summary?period=${period}`);
  return result;
}