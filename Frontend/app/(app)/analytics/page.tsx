"use client";

import { useEffect, useMemo, useState } from "react";
import {
  fetchAnalyticsSummary,
} from "@/lib/data/analytics";
import type { Trade } from "@/lib/types";
import {
  EmptyState,
  ErrorNotice,
  Notice,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { formatCurrency, formatPercent, formatProfitFactor, formatSignedCurrency } from "@/lib/domain/trades";

type Period = "30d" | "90d" | "1y" | "all-time";

const PERIODS: { value: Period; label: string }[] = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "1y", label: "1 year" },
  { value: "all-time", label: "All time" },
];

function GroupTable({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; trades: number; winRate: number; netPnl: number }[];
}) {
  if (rows.length === 0) return null;
  return (
    <div className="tp-card">
      <h2 className="tp-card__title">{title}</h2>
      <div className="tp-table-wrap">
        <table className="tp-table">
          <thead>
            <tr>
              <th>{title}</th>
              <th>Trades</th>
              <th>Win rate</th>
              <th>Net P&L</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.key}</td>
                <td>{row.trades}</td>
                <td>{formatPercent(row.winRate)}</td>
                <td className={row.netPnl >= 0 ? "tp-pos" : "tp-neg"}>
                  {formatSignedCurrency(row.netPnl)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<{
    period: Period;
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
    monthly: { month: string; label: string; pnl: number }[];
    bySymbol: { key: string; trades: number; wins: number; winRate: number; netPnl: number }[];
    bySession: { key: string; trades: number; wins: number; winRate: number; netPnl: number }[];
    byStrategy: { key: string; trades: number; wins: number; winRate: number; netPnl: number }[];
    buyVsSell: { buy: number; sell: number };
    recentTrades: Trade[];
  } | null>(null);
  const [period, setPeriod] = useState<Period>("all-time");
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      const result = await fetchAnalyticsSummary(period);
      if (!active) return;
      setSummary(result.data);
      setConfigured(result.configured);
      setError(result.error);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [period, reloadKey]);

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Metrics computed from your own closed trades."
        actions={
          <select
            className="tp-select"
            style={{ width: "auto" }}
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            aria-label="Analytics period"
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
          Supabase is not configured yet. No metrics are available until trades
          are persisted.
        </Notice>
      ) : null}
      {error ? (
        <ErrorNotice onRetry={() => setReloadKey((key) => key + 1)}>
          {error}
        </ErrorNotice>
      ) : null}

      {loading ? (
        <p className="tp-empty">Computing analytics…</p>
      ) : !summary || summary.stats.totalTrades === 0 ? (
        <div className="tp-card">
          <EmptyState
            title="Not enough data"
            description="Record and close trades to see your win rate, profit factor, drawdown and more."
          />
        </div>
      ) : (
        <>
          <div className="tp-grid tp-grid--3">
            <StatCard label="Closed trades" value={summary.stats.totalTrades} />
            <StatCard
              label="Win rate"
              value={formatPercent(summary.stats.winRate)}
              meta={`${summary.stats.wins} wins · ${summary.stats.losses} losses · ${summary.stats.breakeven} break-even`}
            />
            <StatCard
              label="Net P&L"
              value={formatSignedCurrency(summary.stats.netPnl)}
              tone={summary.stats.netPnl >= 0 ? "positive" : "negative"}
            />
            <StatCard
              label="Profit factor"
              value={formatProfitFactor(summary.stats.profitFactor)}
              meta={`Gross win ${formatCurrency(summary.stats.grossProfit)} · Gross loss ${formatCurrency(summary.stats.grossLoss)}`}
            />
            <StatCard
              label="Expectancy"
              value={formatSignedCurrency(summary.stats.expectancy)}
              tone={summary.stats.expectancy >= 0 ? "positive" : "negative"}
              meta={`Avg win ${formatSignedCurrency(summary.stats.averageWin)} · Avg loss ${formatSignedCurrency(summary.stats.averageLoss)}`}
            />
            <StatCard
              label="Max drawdown"
              value={formatCurrency(summary.stats.maxDrawdown)}
              tone={summary.stats.maxDrawdown > 0 ? "negative" : undefined}
              meta={
                summary.stats.maxDrawdownPct !== null
                  ? `${formatPercent(summary.stats.maxDrawdownPct)} from peak`
                  : "from peak equity"
              }
            />
            <StatCard
              label="Best day"
              value={formatSignedCurrency(summary.stats.bestDay)}
              tone={summary.stats.bestDay > 0 ? "positive" : undefined}
            />
            <StatCard
              label="Longest win streak"
              value={`${summary.stats.longestWinStreak}`}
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

          <GroupTable title="Performance by symbol" rows={summary.bySymbol} />
          <GroupTable title="Performance by session" rows={summary.bySession} />
          <GroupTable title="Performance by strategy" rows={summary.byStrategy} />

          <div className="tp-card">
            <h2 className="tp-card__title">Buy vs sell</h2>
            <div className="tp-grid tp-grid--2" style={{ marginBottom: 0 }}>
              <StatCard
                label="Buy-side net P&L"
                value={formatSignedCurrency(summary.buyVsSell.buy)}
                tone={summary.buyVsSell.buy >= 0 ? "positive" : "negative"}
              />
              <StatCard
                label="Sell-side net P&L"
                value={formatSignedCurrency(summary.buyVsSell.sell)}
                tone={summary.buyVsSell.sell >= 0 ? "positive" : "negative"}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}