/**
 * Database row <-> domain mappers.
 *
 * Postgres returns snake_case columns and numbers-as-strings for `numeric`;
 * timestamps may be Date objects. These helpers normalize both into the JSON
 * contracts the frontend consumes.
 */

import type {
  AssetClass,
  Goal,
  GoalStatus,
  JournalEntry,
  MarketCondition,
  Mood,
  Profile,
  Trade,
  TradeResult,
  TradeSide,
  TradingSession,
} from "../types";

// ------------------------------------------------------------------- trades

export interface TradeRow {
  id: string;
  symbol: string;
  side: string;
  asset_class: string;
  entry_price: number | string;
  exit_price: number | string | null;
  quantity: number | string;
  contract_size: number | string | null;
  fees: number | string | null;
  closed_fraction: number | string | null;
  opened_at: string;
  closed_at: string | null;
  pnl: number | string | null;
  result: string;
  setup: string | null;
  market_condition: string | null;
  session: string | null;
  mood: string | null;
  notes: string | null;
  strategy: string | null;
}

export function toTrade(row: TradeRow): Trade {
  return {
    id: row.id,
    symbol: row.symbol,
    side: row.side as TradeSide,
    assetClass: row.asset_class as AssetClass,
    entryPrice: Number(row.entry_price),
    exitPrice: Number(row.exit_price ?? 0),
    quantity: Number(row.quantity),
    contractSize:
      row.contract_size === null ? undefined : Number(row.contract_size),
    fees: row.fees === null ? undefined : Number(row.fees),
    closedFraction: Number(row.closed_fraction ?? 1),
    openedAt: row.opened_at,
    closedAt: row.closed_at,
    pnl: Number(row.pnl ?? 0),
    result: row.result as TradeResult,
    setup: row.setup ?? undefined,
    marketCondition: (row.market_condition as MarketCondition | null) ?? undefined,
    session: (row.session as TradingSession | null) ?? undefined,
    mood: (row.mood as Mood | null) ?? undefined,
    notes: row.notes ?? undefined,
    strategy: row.strategy ?? undefined,
  };
}

// ---------------------------------------------------------- journal entries

export interface JournalRow {
  id: string;
  trade_id: string | null;
  entry_date: string;
  symbol: string;
  setup: string | null;
  market_condition: string | null;
  mood: string | null;
  result: string;
  pnl: number | string | null;
  lessons: string | null;
}

export function toJournalEntry(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    tradeId: row.trade_id,
    date: row.entry_date,
    symbol: row.symbol,
    setup: row.setup ?? "",
    marketCondition: (row.market_condition as MarketCondition | null) ?? "Other",
    mood: (row.mood as Mood | null) ?? "Calm",
    result: row.result as TradeResult,
    pnl: Number(row.pnl ?? 0),
    lessons: row.lessons ?? "",
  };
}

// -------------------------------------------------------------------- goals

export interface GoalRow {
  id: string;
  text: string;
  target: number | string | null;
  current: number | string | null;
  status: string;
}

export function toGoal(row: GoalRow): Goal {
  return {
    id: row.id,
    text: row.text,
    target: row.target === null ? null : Number(row.target),
    current: row.current === null ? null : Number(row.current),
    status: row.status as GoalStatus,
  };
}

// ------------------------------------------------------------------ profile

export interface ProfileRow {
  full_name: string | null;
  currency: string | null;
  timezone: string | null;
}

export function toProfile(row: ProfileRow): Profile {
  return {
    currency: row.currency ?? "USD",
    timezone: row.timezone ?? "UTC",
    fullName: row.full_name,
  };
}
