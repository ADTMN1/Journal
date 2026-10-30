"use client";

/**
 * Trade data access via the backend API.
 *
 * All calls carry the user's access token; the server scopes every query to
 * the verified JWT subject so the client never supplies a user id.
 */

import { apiGet, apiSend } from "@/lib/api/client";
import type { AssetClass, Trade, TradeResult, TradeSide } from "@/lib/types";
import {
  failed,
  ok,
  unconfigured,
  type DataResult,
} from "@/lib/data/result";

export interface NewTradeInput {
  symbol: string;
  side: TradeSide;
  assetClass: AssetClass;
  entryPrice: number;
  exitPrice: number | null;
  quantity: number;
  contractSize?: number;
  fees?: number;
  closedFraction?: number;
  openedAt: string;
  closedAt: string | null;
  pnl: number;
  result: TradeResult;
  setup?: string;
  marketCondition?: string;
  session?: string;
  mood?: string;
  notes?: string;
  strategy?: string;
}

export async function fetchTrades(): Promise<DataResult<Trade[]>> {
  const result = await apiGet<Trade[]>("/trades");
  return result;
}

export async function createTrade(
  input: NewTradeInput,
): Promise<DataResult<Trade | null>> {
  const result = await apiSend<Trade>("/trades", "POST", input);
  return result;
}

export async function deleteTrade(id: string): Promise<DataResult<boolean>> {
  const result = await apiSend<boolean>(`/trades/${id}`, "DELETE", undefined);
  return result;
}