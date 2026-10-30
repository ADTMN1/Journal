"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createJournalEntry,
  deleteJournalEntry,
  fetchJournalEntries,
} from "@/lib/data/journal";
import { formatSignedCurrency, roundCurrency } from "@/lib/domain/trades";
import type {
  JournalEntry,
  MarketCondition,
  Mood,
  TradeResult,
} from "@/lib/types";
import {
  EmptyState,
  ErrorNotice,
  Notice,
  PageHeader,
  ResultBadge,
  SelectField,
  TextField,
} from "@/components/ui";

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [dateFilter, setDateFilter] = useState("");
  const [resultFilter, setResultFilter] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setLoading(true);
    const result = await fetchJournalEntries();
    setEntries(result.data ?? []);
    setConfigured(result.configured);
    setError(result.error);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(
    () =>
      entries.filter(
        (entry) =>
          (!dateFilter || entry.date.includes(dateFilter)) &&
          (!resultFilter || entry.result === resultFilter),
      ),
    [entries, dateFilter, resultFilter],
  );

  const handleDelete = async (id: string) => {
    const result = await deleteJournalEntry(id);
    if (result.ok) {
      setEntries((prev) => prev.filter((entry) => entry.id !== id));
    } else {
      setError(result.error ?? "Unable to delete the entry.");
    }
  };

  return (
    <>
      <PageHeader
        title="Journal"
        subtitle="Notes, setups and lessons — one trade at a time."
        actions={
          <button
            type="button"
            className="tp-btn tp-btn--primary"
            onClick={() => setShowForm(true)}
          >
            New entry
          </button>
        }
      />

      {!configured ? (
        <Notice>
          Supabase is not configured yet. Journal entries are not persisted.
        </Notice>
      ) : null}
      {error ? <ErrorNotice onRetry={load}>{error}</ErrorNotice> : null}

      <div className="tp-card">
        <div className="tp-filters">
          <TextField
            label="Date"
            name="date"
            placeholder="YYYY-MM-DD"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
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
        </div>
      </div>

      <div className="tp-card">
        <h2 className="tp-card__title">Entries ({filtered.length})</h2>

        {loading ? (
          <p className="tp-empty">Loading entries…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No journal entries"
            description={
              entries.length === 0
                ? "Capture your setups and lessons to build the habit."
                : "No entries match the current filters."
            }
            action={
              entries.length === 0 ? (
                <button
                  type="button"
                  className="tp-btn tp-btn--primary"
                  onClick={() => setShowForm(true)}
                >
                  New entry
                </button>
              ) : undefined
            }
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {filtered.map((entry) => (
              <div
                key={entry.id}
                style={{
                  padding: "16px",
                  background: "var(--tp-surface)",
                  border: "1px solid var(--tp-border)",
                  borderRadius: "var(--tp-radius)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ fontSize: "13px", color: "var(--tp-muted)" }}>
                    {entry.date} · {entry.symbol}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <ResultBadge result={entry.result} />
                    <span
                      className={entry.pnl >= 0 ? "tp-pos" : "tp-neg"}
                      style={{ fontSize: "13px", fontWeight: 600 }}
                    >
                      {formatSignedCurrency(roundCurrency(entry.pnl))}
                    </span>
                  </div>
                </div>
                <p style={{ color: "var(--tp-text-2)", fontSize: "14px", margin: "0 0 8px" }}>
                  {entry.setup || "No setup recorded"}
                </p>
                <p style={{ color: "var(--tp-faint)", fontSize: "12px", margin: "0 0 12px" }}>
                  {entry.marketCondition} · Mood: {entry.mood}
                </p>
                {entry.lessons ? (
                  <p
                    style={{
                      color: "var(--tp-faint)",
                      fontSize: "13px",
                      margin: "0",
                    }}
                  >
                    <strong style={{ color: "var(--tp-muted)" }}>Lessons:</strong>{" "}
                    {entry.lessons}
                  </p>
                ) : null}
                <button
                  type="button"
                  className="tp-btn tp-btn--danger tp-btn--sm"
                  style={{ marginTop: "12px" }}
                  onClick={() => handleDelete(entry.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm ? (
        <JournalEntryForm
          onCancel={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            load();
          }}
        />
      ) : null}
    </>
  );
}

function JournalEntryForm({
  onCancel,
  onSaved,
}: {
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [symbol, setSymbol] = useState("");
  const [setup, setSetup] = useState("");
  const [lessons, setLessons] = useState("");
  const [marketCondition, setMarketCondition] = useState<MarketCondition>("Trending");
  const [mood, setMood] = useState<Mood>("Calm");
  const [result, setResult] = useState<TradeResult>("Win");
  const [pnl, setPnl] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setFormError(null);
    if (!symbol.trim()) {
      setFormError("Instrument is required.");
      return;
    }

    setSaving(true);
    const resultData = await createJournalEntry({
      tradeId: null,
      date,
      symbol: symbol.trim().toUpperCase(),
      setup: setup.trim(),
      marketCondition,
      mood,
      result,
      pnl,
      lessons: lessons.trim(),
    });

    if (!resultData.ok) {
      setFormError(
        resultData.configured
          ? (resultData.error ?? "Unable to save the entry.")
          : "Supabase is not configured — the entry was not saved.",
      );
      setSaving(false);
      return;
    }
    setSaving(false);
    onSaved();
  };

  return (
    <div
      className="tp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="New journal entry"
    >
      <div className="tp-modal">
        <div className="tp-modal__header">
          <h2 className="tp-modal__title">New journal entry</h2>
          <button type="button" className="tp-icon-btn" onClick={onCancel} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="tp-modal__body">
          {formError ? <ErrorNotice>{formError}</ErrorNotice> : null}
          <div className="tp-grid tp-grid--2" style={{ marginBottom: 0 }}>
            <TextField
              label="Date"
              name="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <TextField
              label="Instrument"
              name="symbol"
              placeholder="XAUUSD"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
            />
            <SelectField
              label="Market condition"
              name="condition"
              value={marketCondition}
              onChange={(e) => setMarketCondition(e.target.value as MarketCondition)}
            >
              <option>Trending</option>
              <option>Ranging</option>
              <option>Volatile</option>
              <option>Other</option>
            </SelectField>
            <SelectField
              label="Mood"
              name="mood"
              value={mood}
              onChange={(e) => setMood(e.target.value as Mood)}
            >
              <option>Calm</option>
              <option>Confident</option>
              <option>Anxious</option>
              <option>Frustrated</option>
            </SelectField>
            <SelectField
              label="Result"
              name="result"
              value={result}
              onChange={(e) => setResult(e.target.value as TradeResult)}
            >
              <option>Win</option>
              <option>Loss</option>
              <option>Breakeven</option>
            </SelectField>
            <TextField
              label="P&L"
              name="pnl"
              type="number"
              step="any"
              value={pnl || ""}
              onChange={(e) => setPnl(Number(e.target.value) || 0)}
            />
          </div>
          <TextField
            label="Setup"
            name="setup"
            placeholder="What was the setup?"
            value={setup}
            onChange={(e) => setSetup(e.target.value)}
          />
          <TextField
            label="Lessons learned"
            name="lessons"
            placeholder="What did you learn?"
            value={lessons}
            onChange={(e) => setLessons(e.target.value)}
          />
        </div>
        <div className="tp-modal__footer">
          <button type="button" className="tp-btn tp-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="tp-btn tp-btn--primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save entry"}
          </button>
        </div>
      </div>
    </div>
  );
}