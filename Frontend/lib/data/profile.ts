"use client";

import { apiGet, apiSend } from "@/lib/api/client";
import { failed, ok, unconfigured, type DataResult } from "@/lib/data/result";

export interface Profile {
  currency: string;
  timezone: string;
  fullName?: string | null;
}

export async function fetchProfile(): Promise<DataResult<Profile | null>> {
  const result = await apiGet<Profile | null>("/profile");
  return result;
}

export async function updateProfile(
  input: Profile,
): Promise<DataResult<Profile | null>> {
  const result = await apiSend<Profile>("/profile", "PATCH", input);
  return result;
}