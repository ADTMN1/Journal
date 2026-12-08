"use client";

import { useEffect, useState } from "react";

type Quote = { symbol: string; name: string; price: number; change: number };

const seed: Quote[] = [
  { symbol: "BTC/USD", name: "Bitcoin", price: 0, change: 0 },
  { symbol: "ETH/USD", name: "Ethereum", price: 0, change: 0 },
  { symbol: "AAPL", name: "Apple Inc.", price: 0, change: 0 },
  { symbol: "EUR/USD", name: "Euro / US Dollar", price: 0, change: 0 },
];

function fmt(symbol: string, n: number) {
  if (!n) return "—";
  const digits = symbol === "EUR/USD" ? 4 : 2;
  return n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default function MarketMarquee() {
  const [quotes, setQuotes] = useState<Quote[]>(seed);

  useEffect(() => {
    let on = true;
    const load = async () => {
      try {
        const r = await fetch("/api/markets", { cache: "no-store" });
        const d = await r.json();
        if (!on || !Array.isArray(d.quotes) || !d.quotes.length) return;
        setQuotes(d.quotes as Quote[]);
      } catch {}
    };
    load();
    const id = setInterval(load, 15000);
    return () => { on = false; clearInterval(id); };
  }, []);

  const items = [...quotes, ...quotes];

  return (
    <div className="market-marquee" aria-label="Live market ticker">
      <div className="market-marquee__fade left" />
      <div className="market-marquee__track">
        {items.map((q, i) => {
          const up = q.change >= 0;
          return (
            <div className="ticker-item" key={`${q.symbol}-${i}`} aria-hidden={i >= quotes.length}>
              <span className="ticker-dot" />
              <span className="ticker-symbol">{q.symbol}</span>
              <span className="ticker-price">{q.price ? `${q.symbol === "EUR/USD" ? "" : "$"}${fmt(q.symbol, q.price)}` : "—"}</span>
              <span className={q.price ? (up ? "ticker-chg up" : "ticker-chg down") : "ticker-chg"}>
                {q.price ? `${up ? "+" : ""}${q.change.toFixed(2)}%` : ""}
              </span>
            </div>
          );
        })}
      </div>
      <div className="market-marquee__fade right" />
    </div>
  );
}
