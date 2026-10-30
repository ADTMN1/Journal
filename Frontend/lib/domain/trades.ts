/**
 * Trade domain logic: realized P&L and performance metrics.
 *
 * Kept free of any presentation/React/Supabase imports so it can be unit
 * tested in isolation and shared between the dashboard, analytics, journal
 * and trade forms.
 *
 * Money is calculated in integer cents to avoid floating-point drift, and is
 * only converted back to major units at the edge.
 */

import type {
  AggregateStats,
  AssetClass,
  PerformanceGroup,
  Trade,
  TradeEconomics,
  TradeResult,
  TradeSide,
} from "@/lib/types";

/** Units per 1.00 quantity, by asset class, when not explicitly provided. */
const DEFAULT_CONTRACT_SIZE: Record<AssetClass, number> = {
  forex: 100_000,
  metal: 100,
  crypto: 1,
  stock: 1,
  other: 1,
};

/** P&L below this (in cents) is treated as a breakeven trade. */
const BREAKEVEN_CENTS = 5;

export function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function roundCurrency(value: number): number {
  return fromCents(toCents(value));
}

/**
 * Realized P&L for a single (possibly partially closed) trade, in account
 * currency. Formula intentionally differs per asset class because a "lot"
 * is not the same number of units everywhere.
 */
export function computeTradePnl(economics: TradeEconomics): number {
  const {
    side,
    entryPrice,
    exitPrice,
    quantity,
    assetClass,
    contractSize,
    fees = 0,
    closedFraction = 1,
  } = economics;

  if (
    !Number.isFinite(entryPrice) ||
    !Number.isFinite(exitPrice) ||
    !Number.isFinite(quantity) ||
    entryPrice <= 0 ||
    quantity <= 0
  ) {
    return 0;
  }

  const fraction = clampFraction(closedFraction);
  const unitsPerQuantity = contractSize ?? DEFAULT_CONTRACT_SIZE[assetClass];
  const units = quantity * unitsPerQuantity * fraction;
  const direction = side === "Buy" ? 1 : -1;

  const grossCents = toCents((exitPrice - entryPrice) * units * direction);
  const feeCents = toCents(fees);

  return fromCents(grossCents - feeCents);
}

function clampFraction(fraction: number): number {
  if (!Number.isFinite(fraction) || fraction <= 0) return 0;
  return Math.min(fraction, 1);
}

export function classifyResult(pnl: number, isOpen = false): TradeResult {
  if (isOpen) return "Breakeven";
  const cents = toCents(pnl);
  if (cents > BREAKEVEN_CENTS) return "Win";
  if (cents < -BREAKEVEN_CENTS) return "Loss";
  return "Breakeven";
}

/** A trade is closed once it has an exit timestamp. */
export function isClosed(trade: Pick<Trade, "closedAt">): boolean {
  return trade.closedAt != null;
}

function closedTrades(trades: Trade[]): Trade[] {
  return trades.filter(isClosed);
}

/**
 * Aggregate performance metrics for a set of trades.
 *
 * - Open trades (no `closedAt`) are excluded from P&L metrics.
 * - Zero denominators resolve to 0 rather than NaN/Infinity; an undefined
 *   profit factor (no losses) resolves to `null`.
 * - `maxDrawdownPct` is only computed when `startingBalance` is provided.
 */
export function aggregateStats(
  trades: Trade[],
  options: { startingBalance?: number } = {},
): AggregateStats {
  const closed = closedTrades(trades);

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let grossProfitCents = 0;
  let grossLossCents = 0;

  for (const trade of closed) {
    const cents = toCents(trade.pnl);
    if (cents > BREAKEVEN_CENTS) {
      wins += 1;
      grossProfitCents += cents;
    } else if (cents < -BREAKEVEN_CENTS) {
      losses += 1;
      grossLossCents += Math.abs(cents);
    } else {
      breakeven += 1;
    }
  }

  const decided = wins + losses;
  const netCents = grossProfitCents - grossLossCents;
  const winRate = decided === 0 ? 0 : (wins / decided) * 100;
  const profitFactor =
    grossLossCents === 0
      ? grossProfitCents > 0
        ? null
        : 0
      : grossProfitCents / grossLossCents;
  const averageWinCents = wins === 0 ? 0 : grossProfitCents / wins;
  const averageLossCents = losses === 0 ? 0 : grossLossCents / losses;
  const expectancyCents =
    decided === 0
      ? 0
      : (grossProfitCents / decided) -
        (grossLossCents / decided);

  const { maxDrawdownCents, maxDrawdownPct } = computeDrawdown(
    closed,
    options.startingBalance,
  );
  const streak = computeStreaks(closed);
  const bestDay = computeBestDay(closed);

  return {
    totalTrades: closed.length,
    wins,
    losses,
    breakeven,
    winRate: roundCurrency(winRate),
    grossProfit: fromCents(grossProfitCents),
    grossLoss: fromCents(grossLossCents),
    netPnl: fromCents(netCents),
    profitFactor,
    averageWin: fromCents(averageWinCents),
    averageLoss: fromCents(averageLossCents),
    expectancy: fromCents(expectancyCents),
    maxDrawdown: fromCents(maxDrawdownCents),
    maxDrawdownPct,
    bestDay,
    currentStreak: streak.current,
    longestWinStreak: streak.longestWin,
    longestLossStreak: streak.longestLoss,
  };
}

function chronological(trades: Trade[]): Trade[] {
  return [...trades].sort(
    (a, b) =>
      new Date(a.closedAt ?? a.openedAt).getTime() -
      new Date(b.closedAt ?? b.openedAt).getTime(),
  );
}

function computeDrawdown(
  trades: Trade[],
  startingBalance?: number,
): { maxDrawdownCents: number; maxDrawdownPct: number | null } {
  let equityCents = Number.isFinite(startingBalance)
    ? toCents(startingBalance as number)
    : 0;
  let peakCents = equityCents;
  let maxDrawdownCents = 0;
  let maxDrawdownPct: number | null = null;

  for (const trade of chronological(trades)) {
    equityCents += toCents(trade.pnl);
    if (equityCents > peakCents) peakCents = equityCents;
    const drawdownCents = peakCents - equityCents;
    if (drawdownCents > maxDrawdownCents) {
      maxDrawdownCents = drawdownCents;
      if (peakCents > 0) {
        maxDrawdownPct = (maxDrawdownCents / peakCents) * 100;
      }
    }
  }

  return { maxDrawdownCents, maxDrawdownPct };
}

function computeStreaks(trades: Trade[]): {
  current: number;
  longestWin: number;
  longestLoss: number;
} {
  let current = 0;
  let longestWin = 0;
  let longestLoss = 0;
  let run = 0;

  for (const trade of chronological(trades)) {
    const cents = toCents(trade.pnl);
    if (cents > BREAKEVEN_CENTS) {
      run = run > 0 ? run + 1 : 1;
      longestWin = Math.max(longestWin, run);
    } else if (cents < -BREAKEVEN_CENTS) {
      run = run < 0 ? run - 1 : -1;
      longestLoss = Math.max(longestLoss, Math.abs(run));
    } else {
      run = 0;
    }
    current = run;
  }

  return { current, longestWin, longestLoss };
}

function computeBestDay(trades: Trade[]): number {
  const byDay = new Map<string, number>();
  for (const trade of trades) {
    const iso = trade.closedAt ?? trade.openedAt;
    const day = iso.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + toCents(trade.pnl));
  }

  let best = 0;
  for (const cents of byDay.values()) {
    if (cents > best) best = cents;
  }
  return fromCents(best);
}

/** Group closed trades by an arbitrary key for analytics tables. */
export function groupPerformance(
  trades: Trade[],
  keyFn: (trade: Trade) => string,
): PerformanceGroup[] {
  const groups = new Map<string, Trade[]>();
  for (const trade of closedTrades(trades)) {
    const key = keyFn(trade) || "Unknown";
    const bucket = groups.get(key);
    if (bucket) bucket.push(trade);
    else groups.set(key, [trade]);
  }

  return [...groups.entries()]
    .map(([key, group]) => {
      const stats = aggregateStats(group);
      return {
        key,
        trades: stats.totalTrades,
        wins: stats.wins,
        winRate: stats.winRate,
        netPnl: stats.netPnl,
      };
    })
    .sort((a, b) => b.netPnl - a.netPnl);
}

/** Filter trades to a rolling period relative to `now`. */
export function filterByPeriod(
  trades: Trade[],
  period: string,
  now: Date = new Date(),
): Trade[] {
  if (period === "all-time") return trades;
  const days = period === "30d" ? 30 : period === "90d" ? 90 : 365;
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return trades.filter((trade) => {
    const iso = trade.closedAt ?? trade.openedAt;
    return new Date(iso).getTime() >= cutoff;
  });
}

export interface MonthlyPnlPoint {
  /** ISO month key, e.g. "2026-10". */
  month: string;
  label: string;
  pnl: number;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Net P&L per calendar month for the last `count` months ending at `now`,
 * oldest first. Months with no trades are included with a zero value.
 */
export function monthlyPnlSeries(
  trades: Trade[],
  count = 6,
  now: Date = new Date(),
): MonthlyPnlPoint[] {
  const start = new Date(now.getFullYear(), now.getMonth() - (count - 1), 1);
  const buckets = new Map<string, number>();

  for (const trade of closedTrades(trades)) {
    const date = new Date(trade.closedAt ?? trade.openedAt);
    if (date < start) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    buckets.set(key, (buckets.get(key) ?? 0) + toCents(trade.pnl));
  }

  const points: MonthlyPnlPoint[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    points.push({
      month: key,
      label: `${MONTH_NAMES[date.getMonth()]} '${String(date.getFullYear()).slice(2)}`,
      pnl: fromCents(buckets.get(key) ?? 0),
    });
  }
  return points;
}

export const formatSignedCurrency = (
  value: number,
  currency = "USD",
): string => {
  const formatted = Math.abs(value).toLocaleString("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-${formatted}` : `+${formatted}`;
};

export const formatCurrency = (value: number, currency = "USD"): string =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatProfitFactor = (value: number | null): string => {
  if (value === null) return "∞";
  if (!Number.isFinite(value)) return "∞";
  return value.toFixed(2);
};

export const formatPercent = (value: number, digits = 1): string =>
  `${value.toFixed(digits)}%`;

export { DEFAULT_CONTRACT_SIZE };
export type { TradeSide };
