"use client";

import { apiGet, apiSend } from "@/lib/api/client";
import type { Goal, GoalStatus } from "@/lib/types";
import { failed, ok, unconfigured, type DataResult } from "@/lib/data/result";

export async function fetchGoals(): Promise<DataResult<Goal[]>> {
  const result = await apiGet<Goal[]>("/goals");
  return result;
}

export async function createGoal(input: {
  text: string;
  target: number | null;
}): Promise<DataResult<Goal | null>> {
  const result = await apiSend<Goal>("/goals", "POST", input);
  return result;
}

export async function updateGoalStatus(
  id: string,
  status: GoalStatus,
): Promise<DataResult<boolean>> {
  const result = await apiSend<boolean>(`/goals/${id}`, "PATCH", { status });
  return result;
}

export async function deleteGoal(id: string): Promise<DataResult<boolean>> {
  const result = await apiSend<boolean>(`/goals/${id}`, "DELETE", undefined);
  return result;
}