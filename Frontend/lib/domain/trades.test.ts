import { describe, expect, it } from "vitest";
import {
  aggregateStats,
  classifyResult,
  computeTradePnl,
  filterByPeriod,
  formatProfitFactor,
  groupPerformance,
  monthlyPnlSeries,
} from "@/lib/domain/trades";
import type { Trade } from "@/lib/types";

const closedTrade = (overrides: Partial<Trade> & Pick<Trade, "id" | "pnl" | "openedAt">): Trade => ({
  id: overrides.id,
  symbol: overrides.symbol ?? "XAUUSD",
  side: overrides.side ?? "Buy",
  assetClass: overrides.assetClass ?? "forex",
  entryPrice: overrides.entryPrice ?? 100,
  exitPrice: overrides.exitPrice ?? 101,
  quantity: overrides.quantity ?? 1,
  openedAt: overrides.openedAt,
  closedAt: overrides.closedAt === undefined ? overrides.openedAt : overrides.closedAt,
  result: overrides.result ?? "Win",
  pnl: overrides.pnl,
});

describe("computeTradePnl", () => {
  it("computes a forex long from pip movement and lot size", () => {
    const pnl = computeTradePnl({
      side: "Buy",
      entryPrice: 1.1000,
      exitPrice: 1.1010,
      quantity: 1,
      assetClass: "forex",
      fees: 0,
    });
    expect(pnl).toBeCloseTo(100, 5); // 10 pips × $10/pip/lot = $100
  });

  it("flips the sign for a short", () => {
    const pnl = computeTradePnl({
      side: "Sell",
      entryPrice: 1.1000,
      exitPrice: 1.0990,
      quantity: 0.5,
      assetClass: "forex",
      fees: 0,
    });
    expect(pnl).toBeCloseTo(50, 5);
  });

  it("subtracts fees", () => {
    const pnl = computeTradePnl({
      side: "Buy",
      entryPrice: 1.1000,
      exitPrice: 1.1020,
      quantity: 1,
      assetClass: "forex",
      fees: 7,
    });
    expect(pnl).toBeCloseTo(193, 5);
  });

  it("returns 0 for missing or non-positive inputs", () => {
    expect(
      computeTradePnl({ side: "Buy", entryPrice: 0, exitPrice: 1, quantity: 1, assetClass: "forex" }),
    ).toBe(0);
  });

  it("does not use one formula for every asset class", () => {
    const lotBased = computeTradePnl({
      side: "Buy",
      entryPrice: 2050,
      exitPrice: 2060,
      quantity: 1,
      assetClass: "metal",
    });
    const unitBased = computeTradePnl({
      side: "Buy",
      entryPrice: 65000,
      exitPrice: 66000,
      quantity: 1,
      assetClass: "crypto",
    });
    // 1 standard lot of gold = 100 oz → $1000 move; 1 BTC → $1000 move.
    expect(lotBased).toBeCloseTo(1000, 5);
    expect(unitBased).toBeCloseTo(1000, 5);
  });

  it("scales by the fraction that was closed", () => {
    const pnl = computeTradePnl({
      side: "Buy",
      entryPrice: 1.1000,
      exitPrice: 1.1020,
      quantity: 1,
      assetClass: "forex",
      closedFraction: 0.5,
    });
    expect(pnl).toBeCloseTo(100, 5);
  });
});

describe("classifyResult", () => {
  it("handles wins, losses and breakeven within a tolerance", () => {
    expect(classifyResult(0.06)).toBe("Win");
    expect(classifyResult(-0.06)).toBe("Loss");
    expect(classifyResult(0.02)).toBe("Breakeven");
    expect(classifyResult(0, true)).toBe("Breakeven");
  });
});

describe("aggregateStats", () => {
  it("returns zeros for an empty dataset", () => {
    const stats = aggregateStats([]);
    expect(stats.totalTrades).toBe(0);
    expect(stats.winRate).toBe(0);
    expect(stats.profitFactor).toBe(0);
  });

  it("computes win rate, profit factor and expectancy", () => {
    const trades = [
      closedTrade({ id: "1", pnl: -100, openedAt: "2026-01-01" }),
      closedTrade({ id: "2", pnl: -50, openedAt: "2026-01-02" }),
      closedTrade({ id: "3", pnl: 200, openedAt: "2026-01-03" }),
      closedTrade({ id: "4", pnl: 300, openedAt: "2026-01-04" }),
    ];
    const stats = aggregateStats(trades);
    expect(stats.totalTrades).toBe(4);
    expect(stats.wins).toBe(2);
    expect(stats.losses).toBe(2);
    expect(stats.winRate).toBe(50);
    expect(stats.grossProfit).toBeCloseTo(500, 5);
    expect(stats.grossLoss).toBeCloseTo(150, 5);
    expect(stats.netPnl).toBeCloseTo(350, 5);
    expect(stats.profitFactor).toBeCloseTo(500 / 150, 5);
    expect(stats.expectancy).toBeCloseTo(87.5, 5);
  });

  it("returns null profit factor when there are no losses", () => {
    const stats = aggregateStats([
      closedTrade({ id: "1", pnl: 100, openedAt: "2026-01-01" }),
    ]);
    expect(stats.profitFactor).toBeNull();
  });

  it("excludes open trades", () => {
    const stats = aggregateStats([
      closedTrade({ id: "1", pnl: 100, openedAt: "2026-01-01" }),
      closedTrade({ id: "2", pnl: 999, openedAt: "2026-01-02", closedAt: null }),
    ]);
    expect(stats.totalTrades).toBe(1);
  });

  it("computes max drawdown from the equity curve", () => {
    const trades = [
      closedTrade({ id: "1", pnl: 100, openedAt: "2026-01-01" }),
      closedTrade({ id: "2", pnl: -150, openedAt: "2026-01-02" }),
      closedTrade({ id: "3", pnl: 200, openedAt: "2026-01-03" }),
    ];
    const stats = aggregateStats(trades);
    expect(stats.maxDrawdown).toBeCloseTo(150, 5);
  });

  it("computes winning and losing streaks", () => {
    const trades = [
      closedTrade({ id: "1", pnl: 10, openedAt: "2026-01-01" }),
      closedTrade({ id: "2", pnl: 10, openedAt: "2026-01-02" }),
      closedTrade({ id: "3", pnl: -10, openedAt: "2026-01-03" }),
      closedTrade({ id: "4", pnl: -10, openedAt: "2026-01-04" }),
    ];
    const stats = aggregateStats(trades);
    expect(stats.longestWinStreak).toBe(2);
    expect(stats.longestLossStreak).toBe(2);
    expect(stats.currentStreak).toBe(-2);
  });
});

describe("groupPerformance", () => {
  it("groups closed trades by key and sorts by net P&L", () => {
    const groups = groupPerformance(
      [
        closedTrade({ id: "1", symbol: "A", pnl: 50, openedAt: "2026-01-01" }),
        closedTrade({ id: "2", symbol: "B", pnl: 200, openedAt: "2026-01-02" }),
      ],
      (t) => t.symbol,
    );
    expect(groups.map((g) => g.key)).toEqual(["B", "A"]);
    expect(groups[0].trades).toBe(1);
  });

  it("falls back to an Unknown bucket", () => {
    const groups = groupPerformance(
      [closedTrade({ id: "1", pnl: 10, openedAt: "2026-01-01", session: undefined })],
      (t) => t.session ?? "",
    );
    expect(groups[0].key).toBe("Unknown");
  });
});

describe("monthlyPnlSeries", () => {
  it("includes trailing months with zero P&L", () => {
    const now = new Date(2026, 9, 13); // Oct 2026
    const series = monthlyPnlSeries(
      [closedTrade({ id: "1", pnl: 50, openedAt: "2026-09-15" })],
      3,
      now,
    );
    expect(series).toHaveLength(3);
    expect(series.map((p) => p.pnl)).toEqual([0, 50, 0]);
  });
});

describe("filterByPeriod", () => {
  it("filters by a rolling window", () => {
    const now = new Date(2026, 9, 13);
    const trades = [
      closedTrade({ id: "1", pnl: 1, openedAt: "2026-10-01" }),
      closedTrade({ id: "2", pnl: 2, openedAt: "2025-01-01" }),
    ];
    expect(filterByPeriod(trades, "30d", now)).toHaveLength(1);
  });
});

describe("formatProfitFactor", () => {
  it("renders infinity for a null profit factor", () => {
    expect(formatProfitFactor(null)).toBe("∞");
  });
});