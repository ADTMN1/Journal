/**
 * Shared domain types for the API. Mirrors the contracts returned to the
 * frontend (major currency units, ISO-8601 date strings) so the JSON payloads
 * match the browser's `Trade` / `JournalEntry` / `Goal` shapes exactly.
 */

export type TradeSide = "Buy" | "Sell";
export type TradeResult = "Win" | "Loss" | "Breakeven";
export type MarketCondition = "Trending" | "Ranging" | "Volatile" | "Other";
export type TradingSession = "Asian" | "London" | "New York" | "Other";
export type Mood = "Calm" | "Confident" | "Anxious" | "Frustrated";
export type AssetClass = "forex" | "metal" | "crypto" | "stock" | "other";
export type GoalStatus = "in-progress" | "completed" | "at-risk";
export type Period = "all-time" | "30d" | "90d" | "1y";

export const TRADE_SIDES: readonly TradeSide[] = ["Buy", "Sell"];
export const TRADE_RESULTS: readonly TradeResult[] = ["Win", "Loss", "Breakeven"];
export const ASSET_CLASSES: readonly AssetClass[] = [
  "forex",
  "metal",
  "crypto",
  "stock",
  "other",
];
export const MARKET_CONDITIONS: readonly MarketCondition[] = [
  "Trending",
  "Ranging",
  "Volatile",
  "Other",
];
export const TRADING_SESSIONS: readonly TradingSession[] = [
  "Asian",
  "London",
  "New York",
  "Other",
];
export const MOODS: readonly Mood[] = [
  "Calm",
  "Confident",
  "Anxious",
  "Frustrated",
];
export const GOAL_STATUSES: readonly GoalStatus[] = [
  "in-progress",
  "completed",
  "at-risk",
];

/** Fields required to compute a trade's realized P&L. */
export interface TradeEconomics {
  side: TradeSide;
  entryPrice: number;
  exitPrice: number;
  /** Units: lots for forex/metal, coins for crypto, shares for stocks. */
  quantity: number;
  assetClass: AssetClass;
  /** Optional contract size override (units per lot/share multiplier). */
  contractSize?: number;
  /** Total fees/commissions in account currency. */
  fees?: number;
  /** Portion of the position closed, 0 < closedFraction <= 1. */
  closedFraction?: number;
}

export interface Trade extends TradeEconomics {
  id: string;
  symbol: string;
  openedAt: string;
  closedAt: string | null;
  result: TradeResult;
  pnl: number;
  setup?: string;
  marketCondition?: MarketCondition;
  session?: TradingSession;
  mood?: Mood;
  notes?: string;
  strategy?: string;
}

export interface JournalEntry {
  id: string;
  tradeId: string | null;
  date: string;
  symbol: string;
  setup: string;
  marketCondition: MarketCondition;
  mood: Mood;
  result: TradeResult;
  pnl: number;
  lessons: string;
}

export interface Goal {
  id: string;
  text: string;
  target: number | null;
  current: number | null;
  status: GoalStatus;
}

export interface Profile {
  currency: string;
  timezone: string;
  fullName: string | null;
}

export interface AggregateStats {
  totalTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  grossProfit: number;
  grossLoss: number;
  netPnl: number;
  /** Gross profit / gross loss. `null` when there is no losing trade. */
  profitFactor: number | null;
  averageWin: number;
  averageLoss: number;
  expectancy: number;
  maxDrawdown: number;
  maxDrawdownPct: number | null;
  bestDay: number;
  currentStreak: number;
  longestWinStreak: number;
  longestLossStreak: number;
}

export interface PerformanceGroup {
  key: string;
  trades: number;
  wins: number;
  winRate: number;
  netPnl: number;
}

export interface MonthlyPnlPoint {
  /** ISO month key, e.g. "2026-10". */
  month: string;
  label: string;
  pnl: number;
}

/** Everything the dashboard and analytics pages render. */
export interface AnalyticsSummary {
  period: Period;
  stats: AggregateStats;
  monthly: MonthlyPnlPoint[];
  bySymbol: PerformanceGroup[];
  bySession: PerformanceGroup[];
  byStrategy: PerformanceGroup[];
  buyVsSell: { buy: number; sell: number };
  recentTrades: Trade[];
}

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  name: string | null;
}
