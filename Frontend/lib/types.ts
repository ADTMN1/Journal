/**
 * Shared domain and contract types for PRIMEALFATRADE.
 *
 * These are framework-agnostic and safe to import from both the browser and
 * server code. They intentionally avoid leaking database internals: monetary
 * values are plain numbers (major currency units) and dates are ISO strings.
 */

export type TradeSide = "Buy" | "Sell";
export type TradeResult = "Win" | "Loss" | "Breakeven";
export type MarketCondition = "Trending" | "Ranging" | "Volatile" | "Other";
export type TradingSession = "Asian" | "London" | "New York" | "Other";
export type Mood = "Calm" | "Confident" | "Anxious" | "Frustrated";

export type AssetClass = "forex" | "metal" | "crypto" | "stock" | "other";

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
  /** ISO-8601 timestamp of the entry. */
  openedAt: string;
  /** ISO-8601 timestamp of the exit; null while the trade is open. */
  closedAt: string | null;
  result: TradeResult;
  /** Realized P&L in account currency (major units). */
  pnl: number;
  setup?: string;
  marketCondition?: MarketCondition;
  session?: TradingSession;
  mood?: Mood;
  notes?: string;
  /** Free-form strategy label used for grouping in analytics. */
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

export type GoalStatus = "in-progress" | "completed" | "at-risk";

export type Period = "all-time" | "30d" | "90d" | "1y";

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
  /** Requires a starting balance; `null` otherwise. */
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

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  name: string | null;
}

export interface MonthlyPnlPoint {
  /** ISO month key, e.g. "2026-10". */
  month: string;
  label: string;
  pnl: number;
}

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
