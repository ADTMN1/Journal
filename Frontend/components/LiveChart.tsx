"use client";

import { useEffect, useMemo, useState } from "react";

type Point = { t: number; c: number };

const ASSETS = [
  { key: "BTCUSD", label: "BTC" },
  { key: "ETHUSD", label: "ETH" },
  { key: "AAPL", label: "AAPL" },
  { key: "EURUSD", label: "EUR/USD" },
] as const;

type AssetKey = (typeof ASSETS)[number]["key"];

function fmtPrice(key: string, n: number) {
  if (!n) return "—";
  const digits = key === "EURUSD" ? 4 : 2;
  return n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default function LiveChart({ className = "" }: { className?: string }) {
  const [asset, setAsset] = useState<AssetKey>("BTCUSD");
  const [points, setPoints] = useState<Point[]>([]);
  const [symbol, setSymbol] = useState("BTC/USD");
  const [name, setName] = useState("Bitcoin");
  const [tf, setTf] = useState("48H");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let on = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/chart?symbol=${asset}`, { cache: "no-store" });
        const d = await r.json();
        if (!on) return;
        setPoints(Array.isArray(d.points) ? d.points : []);
        if (d.symbol) setSymbol(d.symbol);
        if (d.name) setName(d.name);
        if (d.tf) setTf(d.tf);
      } catch {
        if (on) setPoints([]);
      } finally {
        if (on) setLoading(false);
      }
    };
    setLoading(true);
    load();
    const id = setInterval(load, 30000);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [asset]);

  const { path, area, min, max, last, change } = useMemo(() => {
    if (points.length < 2) return { path: "", area: "", min: 0, max: 0, last: 0, change: 0 };
    const vals = points.map((p) => p.c);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = max - min || 1;
    const w = 700;
    const h = 320;
    const px = (i: number) => (i / (points.length - 1)) * w;
    const py = (v: number) => h - ((v - min) / pad) * (h - 56) - 28;
    const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${px(i).toFixed(2)} ${py(p.c).toFixed(2)}`).join(" ");
    const area = `${path} L ${w} ${h} L 0 ${h} Z`;
    const last = vals[vals.length - 1];
    const prev = vals[0];
    const change = prev ? ((last - prev) / prev) * 100 : 0;
    return { path, area, min, max, last, change };
  }, [points]);

  const up = change >= 0;
  const color = up ? "#35c87a" : "#f06a5a";

  return (
    <div className={`live-chart ${className}`.trim()}>
      <div className="live-chart__top">
        <div className="live-chart__identity">
          <p className="live-chart__label"><span className="live-dot" /> LIVE MARKET</p>
          <p className="live-chart__symbol">{symbol}</p>
          <p className="live-chart__name">{name}</p>
        </div>
        <div className="live-chart__price-wrap">
          <p className="live-chart__price">{last ? `${asset === "EURUSD" ? "" : "$"}${fmtPrice(asset, last)}` : "—"}</p>
          <p className={up ? "live-chart__chg up" : "live-chart__chg down"}>
            {last ? `${up ? "+" : ""}${change.toFixed(2)}%` : "—"}
          </p>
        </div>
      </div>

      <div className="live-chart__tabs" aria-label="Select market">
        {ASSETS.map((a) => (
          <button
            key={a.key}
            type="button"
            className={asset === a.key ? "live-tab on" : "live-tab"}
            onClick={() => setAsset(a.key)}
          >
            {a.label}
          </button>
        ))}
        <span className="live-chart__tf">{tf}</span>
      </div>

      <div className="live-chart__plot">
        {points.length > 1 ? (
          <svg viewBox="0 0 700 320" preserveAspectRatio="none" role="img" aria-label={`${symbol} price chart`}>
            <defs>
              <linearGradient id={`lcg-${asset}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((i) => (
              <line key={i} x1="0" x2="700" y1={20 + i * 70} y2={20 + i * 70} stroke="rgba(255,255,255,0.07)" />
            ))}
            <path d={area} fill={`url(#lcg-${asset})`} />
            <path d={path} fill="none" stroke={color} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx="700" cy={(320 - ((last - min) / ((max - min) || 1)) * (320 - 56) - 28).toFixed(2)} r="4" fill={color} />
          </svg>
        ) : (
          <div className="live-chart__loading">{loading ? "Loading live data…" : "Market data unavailable"}</div>
        )}
      </div>

      <div className="live-chart__bottom">
        <span className="live-chart__range">RANGE <b>{last ? `${asset === "EURUSD" ? "" : "$"}${fmtPrice(asset, min)} — ${asset === "EURUSD" ? "" : "$"}${fmtPrice(asset, max)}` : "—"}</b></span>
        <span className="live-chart__source">Real-time market data</span>
      </div>
    </div>
  );
}
