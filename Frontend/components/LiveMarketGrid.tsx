"use client";

import { useEffect, useState } from "react";

type Quote = { symbol: string; name: string; price: number; change: number };

const fallback: Quote[] = [
  { symbol: "BTC/USD", name: "Bitcoin", price: 0, change: 0 },
  { symbol: "ETH/USD", name: "Ethereum", price: 0, change: 0 },
  { symbol: "AAPL", name: "Apple Inc.", price: 0, change: 0 },
  { symbol: "EUR/USD", name: "Euro / US Dollar", price: 0, change: 0 },
];

function fmtPrice(symbol: string, n: number) {
  if (!n) return "—";
  const digits = symbol.includes("/") && !symbol.startsWith("BTC") && !symbol.startsWith("ETH") ? 4 : 2;
  return n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default function LiveMarketGrid() {
  const [quotes, setQuotes] = useState<Quote[]>(fallback);

  useEffect(() => {
    let on = true;
    const load = async () => {
      try {
        const r = await fetch("/api/markets", { cache: "no-store" });
        const d = await r.json();
        if (!on) return;
        if (Array.isArray(d.quotes) && d.quotes.length) setQuotes(d.quotes);
      } catch {}
    };
    load();
    const id = setInterval(load, 15000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="mkt-grid">
      {quotes.map((m) => {
        const up = m.change >= 0;
        return (
          <div className="mkt-card" key={m.symbol}>
            <div className="mkt-card-top">
              <span className="mkt-symbol">{m.symbol}</span>
              <span className={up ? "mkt-chg up" : "mkt-chg down"}>
                {m.price ? `${up ? "+" : ""}${m.change.toFixed(2)}%` : "—"}
              </span>
            </div>
            <p className="mkt-name">{m.name}</p>
            <p className="mkt-price">{fmtPrice(m.symbol, m.price)}</p>
          </div>
        );
      })}
    </div>
  );
}
