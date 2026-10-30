"use client";

import { apiGet, apiSend } from "@/lib/api/client";
import type { JournalEntry, MarketCondition, Mood, TradeResult } from "@/lib/types";
import { failed, ok, unconfigured, type DataResult } from "@/lib/data/result";

export async function fetchJournalEntries(): Promise<DataResult<JournalEntry[]>> {
  const result = await apiGet<JournalEntry[]>("/journal");
  return result;
}

export async function deleteJournalEntry(id: string): Promise<DataResult<boolean>> {
  const result = await apiSend<boolean>(`/journal/${id}`, "DELETE", undefined);
  return result;
}

export async function createJournalEntry(input: {
  tradeId: string | null;
  date: string;
  symbol: string;
  setup: string;
  marketCondition: MarketCondition;
  mood: Mood;
  result: TradeResult;
  pnl: number;
  lessons: string;
}): Promise<DataResult<JournalEntry | null>> {
  const result = await apiSend<JournalEntry>("/journal", "POST", input);
  return result;
}