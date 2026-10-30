"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchAnalyticsSummary } from "@/lib/data/analytics";
import type { MonthlyPnlPoint, Trade } from "@/lib/types";
import {
  EmptyState,
  ErrorNotice,
  Notice,
  PageHeader,
  ResultBadge,
  StatCard,
} from "@/components/ui";

type Period = "30d" | "90d" | "1y" | "all-time";

const PERIODS: { value: Period; label: string }[] = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "1y", label: "1 year" },
  { value: "all-time", label: "All time" },
];

function Chart({ points }: { points: MonthlyPnlPoint[] }) {
  const max = Math.max(...points.map((p) => Math.abs(p.pnl)), 1);
  return (
    <div className="tp-card">
      <h2 className="tp-card__title">Monthly net P&L</h2>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: "16px",
          height: "180px",
          paddingTop: "8px",
        }}
        role="img"
        aria-label="Monthly net P&L bar chart"
      >
        {points.map((point) => {
          const height = (Math.abs(point.pnl) / max) * 100;
          const positive = point.pnl >= 0;
          return (
            <div
              key={point.month}
              style={{ flex: 1 }}
              title={`${point.label}: ${point.pnl >= 0 ? "+" : ""}${point.pnl.toFixed(2)}`}
            >
              <div
                style={{
                  height: `${Math.max(height, 2)}%`,
                  background: positive ? "var(--tp-accent)" : "var(--tp-danger)",
                  borderRadius: "4px 4px 0 0",
                  marginBottom: "4px",
                }}
              />
              <span style={{ fontSize: "11px", color: "var(--tp-faint)" }}>
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<{
    stats: {
      totalTrades: number;
      wins: number;
      losses: number;
      breakeven: number;
      winRate: number;
      grossProfit: number;
      grossLoss: number;
      netPnl: number;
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
    };
    monthly: MonthlyPnlPoint[];
    recentTrades: Trade[];
  } | null>(null);
  const [period, setPeriod] = useState<Period>("30d");
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchAnalyticsSummary(period);
    setConfigured(result.configured);
    setError(result.error);
    setSummary(result.data);
    setLoading(false);
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Your performance at a glance."
        actions={
          <select
            className="tp-select"
            style={{ width: "auto" }}
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            aria-label="Performance period"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        }
      />

      {!configured ? (
        <Notice>
          Supabase is not configured yet, so live data is unavailable. Add
          NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to start
          recording trades.
        </Notice>
      ) : null}
      {error ? <ErrorNotice onRetry={load}>{error}</ErrorNotice> : null}

      {loading ? (
        <p className="tp-empty">Loading performance…</p>
      ) : !summary || summary.stats.totalTrades === 0 ? (
        <>
          <div className="tp-grid tp-grid--3">
            <StatCard label="Total trades" value="0" />
            <StatCard label="Win rate" value="0%" />
            <StatCard label="Net P&L" value="$0.00" />
          </div>
          <div className="tp-card">
            <EmptyState
              title="No closed trades yet"
              description="Once you record trades, your performance metrics and monthly P&L chart will appear here."
              action={
                <Link href="/trades" className="tp-btn tp-btn--primary">
                  Add your first trade
                </Link>
              }
            />
          </div>
        </>
      ) : (
        <>
          <div className="tp-grid tp-grid--3">
            <StatCard label="Total trades" value={summary.stats.totalTrades} />
            <StatCard label="Win rate" value={`${summary.stats.winRate.toFixed(1)}%`} />
            <StatCard
              label="Net P&L"
              value={summary.stats.netPnl >= 0 ? `+$${summary.stats.netPnl.toFixed(2)}` : `-$${Math.abs(summary.stats.netPnl).toFixed(2)}`}
              tone={summary.stats.netPnl >= 0 ? "positive" : "negative"}
            />
            <StatCard
              label="Profit factor"
              value={summary.stats.profitFactor === null ? "∞" : summary.stats.profitFactor.toFixed(2)}
            />
            <StatCard
              label="Expectancy"
              value={summary.stats.expectancy >= 0 ? `+$${summary.stats.expectancy.toFixed(2)}` : `-$${Math.abs(summary.stats.expectancy).toFixed(2)}`}
              tone={summary.stats.expectancy >= 0 ? "positive" : "negative"}
            />
            <StatCard
              label="Current streak"
              value={
                summary.stats.currentStreak > 0
                  ? `${summary.stats.currentStreak} wins`
                  : summary.stats.currentStreak < 0
                    ? `${Math.abs(summary.stats.currentStreak)} losses`
                    : "—"
              }
            />
          </div>

          <Chart points={summary.monthly} />

          <div className="tp-card">
            <h2 className="tp-card__title">Recent trades</h2>
            <div className="tp-table-wrap">
              <table className="tp-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Symbol</th>
                    <th>Side</th>
                    <th>P&L</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentTrades.map((trade) => (
                    <tr key={trade.id}>
                      <td>{trade.closedAt?.slice(0, 10) ?? trade.openedAt.slice(0, 10)}</td>
                      <td>{trade.symbol}</td>
                      <td>{trade.side}</td>
                      <td className={trade.pnl >= 0 ? "tp-pos" : "tp-neg"}>
                        {trade.pnl >= 0 ? `+$${trade.pnl.toFixed(2)}` : `-$${Math.abs(trade.pnl).toFixed(2)}`}
                      </td>
                      <td>
                        <ResultBadge result={trade.result} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tp-grid tp-grid--3">
            <Link href="/trades" className="tp-btn tp-btn--primary">
              Add trade
            </Link>
            <Link href="/journal" className="tp-btn tp-btn--ghost">
              Open journal
            </Link>
            <Link href="/analytics" className="tp-btn tp-btn--ghost">
              View analytics
            </Link>
          </div>
        </>
      )}
    </>
  );
}