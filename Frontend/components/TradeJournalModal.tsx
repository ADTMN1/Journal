"use client";

import { useMemo, useState } from "react";
import type {
  AssetClass,
  MarketCondition,
  Mood,
  TradeResult,
  TradeSide,
  TradingSession,
} from "@/lib/types";
import { classifyResult, computeTradePnl, formatSignedCurrency } from "@/lib/domain/trades";
import { validateTrade, hasErrors } from "@/lib/validation";
import { createTrade } from "@/lib/data/trades";
import { ErrorNotice, Notice, SelectField, TextField } from "@/components/ui";

interface TradeFormState {
  tradeDate: string;
  symbol: string;
  side: TradeSide;
  assetClass: AssetClass;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  fees: number;
  marketCondition: MarketCondition;
  session: TradingSession;
  result: TradeResult;
  mood: Mood;
  setup: string;
  notes: string;
}

const INITIAL: TradeFormState = {
  tradeDate: new Date().toISOString().slice(0, 10),
  symbol: "",
  side: "Buy",
  assetClass: "forex",
  entryPrice: 0,
  exitPrice: 0,
  quantity: 0,
  fees: 0,
  marketCondition: "Trending",
  session: "Asian",
  result: "Win",
  mood: "Calm",
  setup: "",
  notes: "",
};

function numberOr(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function TradeJournalModal({
  onCancel,
  onSaved,
}: {
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [fields, setFields] = useState<TradeFormState>(INITIAL);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof TradeFormState>(key: K, value: TradeFormState[K]) =>
    setFields((prev) => ({ ...prev, [key]: value }));

  const pnl = useMemo(
    () =>
      computeTradePnl({
        side: fields.side,
        entryPrice: fields.entryPrice,
        exitPrice: fields.exitPrice,
        quantity: fields.quantity,
        assetClass: fields.assetClass,
        fees: fields.fees,
      }),
    [fields.side, fields.entryPrice, fields.exitPrice, fields.quantity, fields.assetClass, fields.fees],
  );

  const result = classifyResult(pnl);
  const isOpen = !fields.exitPrice;

  const handleSubmit = async () => {
    setFormError(null);

    const errors = validateTrade(
      { symbol: fields.symbol, entryPrice: fields.entryPrice, exitPrice: fields.exitPrice, quantity: fields.quantity },
      { isOpen },
    );
    if (hasErrors(errors)) {
      setFormError(
        errors.symbol ??
          errors.entryPrice ??
          errors.exitPrice ??
          errors.quantity ??
          "Please review the highlighted fields.",
      );
      return;
    }

    setSaving(true);
    const openedAt = `${fields.tradeDate}T00:00:00`;
    const saveResult = await createTrade({
      symbol: fields.symbol.trim().toUpperCase(),
      side: fields.side,
      assetClass: fields.assetClass,
      entryPrice: fields.entryPrice,
      exitPrice: isOpen ? null : fields.exitPrice,
      quantity: fields.quantity,
      fees: fields.fees,
      openedAt,
      closedAt: isOpen ? null : `${fields.tradeDate}T23:59:59`,
      pnl: isOpen ? 0 : pnl,
      result: isOpen ? "Breakeven" : result,
      setup: fields.setup,
      marketCondition: fields.marketCondition,
      session: fields.session,
      mood: fields.mood,
      notes: fields.notes,
    });

    if (!saveResult.ok) {
      setFormError(
        saveResult.configured
          ? (saveResult.error ?? "Unable to save the trade.")
          : "Supabase is not configured — the trade was not saved.",
      );
      setSaving(false);
      return;
    }

    setSaving(false);
    onSaved();
  };

  return (
    <div className="tp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Record a trade">
      <div className="tp-modal">
        <div className="tp-modal__header">
          <h2 className="tp-modal__title">Record a trade</h2>
          <button
            type="button"
            className="tp-icon-btn"
            onClick={onCancel}
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="tp-modal__body">
          {formError ? <ErrorNotice>{formError}</ErrorNotice> : null}
          {!isOpen ? (
            <Notice>
              Estimated P&L: {formatSignedCurrency(pnl)} — classified as {result}.
            </Notice>
          ) : (
            <Notice>Open trade — P&L will be finalized when you close it.</Notice>
          )}

          <div className="tp-grid tp-grid--2" style={{ marginBottom: 0 }}>
            <TextField
              label="Trade date"
              name="tradeDate"
              type="date"
              value={fields.tradeDate}
              onChange={(e) => set("tradeDate", e.target.value)}
            />
            <TextField
              label="Instrument"
              name="symbol"
              placeholder="XAUUSD"
              value={fields.symbol}
              onChange={(e) => set("symbol", e.target.value)}
            />
            <SelectField
              label="Side"
              name="side"
              value={fields.side}
              onChange={(e) => set("side", e.target.value as TradeSide)}
            >
              <option value="Buy">Buy</option>
              <option value="Sell">Sell</option>
            </SelectField>
            <SelectField
              label="Asset class"
              name="assetClass"
              value={fields.assetClass}
              onChange={(e) => set("assetClass", e.target.value as AssetClass)}
            >
              <option value="forex">Forex</option>
              <option value="metal">Metal</option>
              <option value="crypto">Crypto</option>
              <option value="stock">Stock</option>
              <option value="other">Other</option>
            </SelectField>
            <TextField
              label="Entry price"
              name="entryPrice"
              type="number"
              min="0"
              step="any"
              value={fields.entryPrice || ""}
              onChange={(e) => set("entryPrice", numberOr(e.target.value))}
            />
            <TextField
              label="Exit price (blank = open trade)"
              name="exitPrice"
              type="number"
              min="0"
              step="any"
              value={fields.exitPrice || ""}
              onChange={(e) => set("exitPrice", numberOr(e.target.value))}
            />
            <TextField
              label="Quantity (lots / units)"
              name="quantity"
              type="number"
              min="0"
              step="any"
              value={fields.quantity || ""}
              onChange={(e) => set("quantity", numberOr(e.target.value))}
            />
            <TextField
              label="Fees & commissions"
              name="fees"
              type="number"
              min="0"
              step="any"
              value={fields.fees || ""}
              onChange={(e) => set("fees", numberOr(e.target.value))}
            />
            <SelectField
              label="Market condition"
              name="marketCondition"
              value={fields.marketCondition}
              onChange={(e) => set("marketCondition", e.target.value as MarketCondition)}
            >
              <option>Trending</option>
              <option>Ranging</option>
              <option>Volatile</option>
              <option>Other</option>
            </SelectField>
            <SelectField
              label="Trading session"
              name="session"
              value={fields.session}
              onChange={(e) => set("session", e.target.value as TradingSession)}
            >
              <option>Asian</option>
              <option>London</option>
              <option>New York</option>
              <option>Other</option>
            </SelectField>
            <SelectField
              label="Mood"
              name="mood"
              value={fields.mood}
              onChange={(e) => set("mood", e.target.value as Mood)}
            >
              <option>Calm</option>
              <option>Confident</option>
              <option>Anxious</option>
              <option>Frustrated</option>
            </SelectField>
            <SelectField
              label="Result (overrides auto-classification)"
              name="result"
              value={fields.result}
              onChange={(e) => set("result", e.target.value as TradeResult)}
            >
              <option>Win</option>
              <option>Loss</option>
              <option>Breakeven</option>
            </SelectField>
          </div>

          <TextField
            label="Setup / strategy"
            name="setup"
            placeholder="e.g. Breakout retest on H1"
            value={fields.setup}
            onChange={(e) => set("setup", e.target.value)}
          />
          <TextField
            label="Notes"
            name="notes"
            placeholder="What did you learn?"
            value={fields.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>

        <div className="tp-modal__footer">
          <button type="button" className="tp-btn tp-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="tp-btn tp-btn--primary"
            onClick={handleSubmit}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save trade"}
          </button>
        </div>
      </div>
    </div>
  );
}