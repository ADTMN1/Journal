"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatSignedCurrency,
  roundCurrency,
} from "@/lib/domain/trades";
import { deleteTrade, fetchTrades } from "@/lib/data/trades";
import type { Trade } from "@/lib/types";
import {
  EmptyState,
  ErrorNotice,
  Notice,
  PageHeader,
  ResultBadge,
  SelectField,
} from "@/components/ui";
import TradeJournalModal from "@/components/TradeJournalModal";

type SortKey = "date-desc" | "date-asc" | "pnl-desc" | "pnl-asc";

export default function TradesPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [symbolFilter, setSymbolFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("date-desc");

  const load = async () => {
    setLoading(true);
    const result = await fetchTrades();
    setTrades(result.data ?? []);
    setConfigured(result.configured);
    setError(result.error);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const symbols = useMemo(
    () => [...new Set(trades.map((t) => t.symbol))].sort(),
    [trades],
  );

  const filtered = useMemo(() => {
    const list = trades.filter(
      (trade) =>
        (!symbolFilter || trade.symbol === symbolFilter) &&
        (!resultFilter || trade.result === resultFilter),
    );
    list.sort((a, b) => {
      const byDate = a.openedAt.localeCompare(b.openedAt);
      const byPnl = a.pnl - b.pnl;
      switch (sortBy) {
        case "date-asc":
          return byDate;
        case "pnl-desc":
          return -byPnl;
        case "pnl-asc":
          return byPnl;
        default:
          return -byDate;
      }
    });
    return list;
  }, [trades, symbolFilter, resultFilter, sortBy]);

  const handleDelete = async (id: string) => {
    const result = await deleteTrade(id);
    if (result.ok) {
      setTrades((prev) => prev.filter((t) => t.id !== id));
    } else {
      setError(result.error ?? "Unable to delete the trade.");
    }
  };

  return (
    <>
      <PageHeader
        title="Trades"
        subtitle="Record and review your trade history."
        actions={
          <button
            type="button"
            className="tp-btn tp-btn--primary"
            onClick={() => setShowModal(true)}
          >
            Add trade
          </button>
        }
      />

      {!configured ? (
        <Notice>
          Supabase is not configured yet. Trades are not saved; this screen is
          showing an empty history.
        </Notice>
      ) : null}
      {error ? <ErrorNotice onRetry={load}>{error}</ErrorNotice> : null}

      <div className="tp-card">
        <div className="tp-filters">
          <SelectField
            label="Instrument"
            name="symbol"
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
          >
            <option value="">All</option>
            {symbols.map((symbol) => (
              <option key={symbol} value={symbol}>
                {symbol}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Result"
            name="result"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
          >
            <option value="">All</option>
            <option value="Win">Win</option>
            <option value="Loss">Loss</option>
            <option value="Breakeven">Breakeven</option>
          </SelectField>
          <SelectField
            label="Sort"
            name="sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
          >
            <option value="date-desc">Date (newest)</option>
            <option value="date-asc">Date (oldest)</option>
            <option value="pnl-desc">P&L (highest)</option>
            <option value="pnl-asc">P&L (lowest)</option>
          </SelectField>
        </div>
      </div>

      <div className="tp-card">
        <h2 className="tp-card__title">
          Trade history ({filtered.length})
        </h2>

        {loading ? (
          <p className="tp-empty">Loading trades…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No trades found"
            description={
              trades.length === 0
                ? "Record your first trade to build your history."
                : "No trades match the current filters."
            }
            action={
              trades.length === 0 ? (
                <button
                  type="button"
                  className="tp-btn tp-btn--primary"
                  onClick={() => setShowModal(true)}
                >
                  Add trade
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="tp-table-wrap">
            <table className="tp-table">
              <thead>
                <tr>
                  <th>Opened</th>
                  <th>Symbol</th>
                  <th>Side</th>
                  <th>Entry</th>
                  <th>Exit</th>
                  <th>Qty</th>
                  <th>P&L</th>
                  <th>Result</th>
                  <th>
                    <span className="tp-visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((trade) => (
                  <tr key={trade.id}>
                    <td>{trade.openedAt.slice(0, 10)}</td>
                    <td>{trade.symbol}</td>
                    <td>{trade.side}</td>
                    <td>{trade.entryPrice}</td>
                    <td>{trade.closedAt ? trade.exitPrice : "—"}</td>
                    <td>{roundCurrency(trade.quantity)}</td>
                    <td className={trade.pnl >= 0 ? "tp-pos" : "tp-neg"}>
                      {trade.closedAt ? formatSignedCurrency(trade.pnl) : "—"}
                    </td>
                    <td>
                      <ResultBadge result={trade.result} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="tp-btn tp-btn--danger tp-btn--sm"
                        onClick={() => handleDelete(trade.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal ? (
        <TradeJournalModal
          onCancel={() => setShowModal(false)}
          onSaved={() => {
            setShowModal(false);
            load();
          }}
        />
      ) : null}
    </>
  );
}