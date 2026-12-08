"use client";

import { useState } from "react";

const TOP_MOVERS = [
  { ticker: "TRUMP", name: "OFFICIAL TRUMP", price: "$1.08", change: "50.52" },
  { ticker: "WLFI", name: "World Liberty Financial", price: "$0.0163", change: "27.16" },
  { ticker: "ACE", name: "Fusionist", price: "$0.0844", change: "14.89" },
  { ticker: "CHIP", name: "USD.AI", price: "$0.0312", change: "11.62" },
];

const VOLUME = [
  { ticker: "USDT", name: "Tether", price: "$62.23B", change: "24.12" },
  { ticker: "BTC", name: "Bitcoin", price: "$33.83B", change: "27.57" },
  { ticker: "USDC", name: "USD Coin", price: "$13.74B", change: "15.72" },
  { ticker: "ETH", name: "Ethereum", price: "$12.49B", change: "31.77" },
];

const MARKET_CAP = [
  { ticker: "BTC", name: "Bitcoin", price: "$1.22T" },
  { ticker: "ETH", name: "Ethereum", price: "$206.38B" },
  { ticker: "USDT", name: "Tether", price: "$173.18B" },
  { ticker: "BNB", name: "BNB", price: "$73.84B" },
];

const TABS = [
  { key: "all", label: "All assets" },
  { key: "gainers", label: "Top gainers" },
  { key: "losers", label: "Top losers" },
  { key: "new", label: "New assets" },
];

const ASSETS = [
  { ticker: "BTC", name: "Bitcoin", price: "$60,655.32", change: "3.29", vol: "$33.83B", cap: "$1.22T" },
  { ticker: "ETH", name: "Ethereum", price: "$1,686.64", change: "3.64", vol: "$12.48B", cap: "$206.37B" },
  { ticker: "USDT", name: "Tether", price: "$0.9990", change: "0.01", vol: "$62.22B", cap: "$173.17B" },
  { ticker: "BNB", name: "BNB", price: "$561.79", change: "2.22", vol: "$1.01B", cap: "$73.84B" },
  { ticker: "USDC", name: "USD Coin", price: "$0.9998", change: "0.00", vol: "$13.73B", cap: "$69.06B" },
  { ticker: "XRP", name: "XRP", price: "$0.9539", change: "3.06", vol: "$1.46B", cap: "$60.6B" },
  { ticker: "SOL", name: "Solana", price: "$73.29", change: "3.89", vol: "$2.24B", cap: "$43.36B" },
  { ticker: "TRX", name: "Tron", price: "$0.2895", change: "2.09", vol: "$447.29M", cap: "$27.54B" },
  { ticker: "HYPE", name: "Hyperliquid", price: "$68.97", change: "6.95", vol: "$1.3B", cap: "$17.34B" },
  { ticker: "ZEC", name: "Zcash", price: "$848.09", change: "9.67", vol: "$966.09M", cap: "$14.33B" },
  { ticker: "DOGE", name: "Dogecoin", price: "$0.0591", change: "2.88", vol: "$517.17M", cap: "$9.27B" },
  { ticker: "XMR", name: "Monero", price: "$383.64", change: "1.02", vol: "$58.43M", cap: "$7.22B" },
  { ticker: "WBTC", name: "Wrapped Bitcoin", price: "$60,675.68", change: "3.19", vol: "$307.88M", cap: "$7.14B" },
  { ticker: "LINK", name: "Chainlink", price: "$9.13", change: "1.23", vol: "$301.13M", cap: "$7B" },
  { ticker: "ADA", name: "Cardano", price: "$0.1504", change: "5.39", vol: "$230.25M", cap: "$5.54B" },
  { ticker: "XLM", name: "Stellar", price: "$0.1261", change: "4.14", vol: "$92.27M", cap: "$4.47B" },
  { ticker: "BCH", name: "Bitcoin Cash", price: "$217.63", change: "4.58", vol: "$134.27M", cap: "$4.38B" },
  { ticker: "NEAR", name: "Near Protocol", price: "$3.24", change: "9.60", vol: "$601.84M", cap: "$4.24B" },
  { ticker: "LTC", name: "Litecoin", price: "$43.42", change: "1.05", vol: "$206.46M", cap: "$3.37B" },
  { ticker: "UNI", name: "Uniswap", price: "$4.92", change: "7.10", vol: "$332.15M", cap: "$3.06B" },
];

export default function AnalyticsPage() {
  const [tab, setTab] = useState<"all" | "gainers" | "losers" | "new">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = ASSETS.filter((a) =>
    a.ticker.toLowerCase().includes(query.toLowerCase()) ||
    a.name.toLowerCase().includes(query.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / 10);
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * 10, currentPage * 10);

  return (
    <div className="tp-market-page">
      <header className="tp-market-header">
        <div className="tp-market-header__text">
          <h1 className="tp-market-header__title">Market overview</h1>
          <p className="tp-market-header__subtitle">Get an AI news summary</p>
        </div>
      </header>

      <section className="tp-section tp-section--top-movers">
        <h2 className="tp-section__title">Top movers</h2>
        <div className="tp-movers">
          <div className="tp-mover__group">
            <span className="tp-mover__label">24H</span>
            {TOP_MOVERS.map((m) => (
              <div key={m.ticker} className="tp-mover__item">
                <span className="tp-mover__ticker">{m.ticker}</span>
                <span className="tp-mover__name">{m.name}</span>
                <span className="tp-mover__price">{m.price}</span>
                <span className="tp-mover__change tp-up">{m.change}%</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-section tp-section--volume">
        <h2 className="tp-section__title">Volume</h2>
        <div className="tp-movers">
          <div className="tp-mover__group">
            <span className="tp-mover__label">24H</span>
            {VOLUME.map((v) => (
              <div key={v.ticker} className="tp-mover__item">
                <span className="tp-mover__ticker">{v.ticker}</span>
                <span className="tp-mover__name">{v.name}</span>
                <span className="tp-mover__price">{v.price}</span>
                <span className="tp-mover__change tp-up">{v.change}%</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-section tp-section--market-cap">
        <h2 className="tp-section__title">Market cap</h2>
        <div className="tp-movers">
          <div className="tp-mover__group">
            {MARKET_CAP.map((c) => (
              <div key={c.ticker} className="tp-mover__item tp-mover__item--cap">
                <span className="tp-mover__ticker">{c.ticker}</span>
                <span className="tp-mover__name">{c.name}</span>
                <span className="tp-mover__price">{c.price}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="tp-section tp-section--assets">
        <div className="tp-assets__bar">
          <div className="tp-assets__tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                className={`tp-asset-tab ${tab === t.key ? "is-active" : ""}`}
                onClick={() => { setTab(t.key as "all" | "gainers" | "losers" | "new"); setPage(1); }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="tp-assets__search">
            <input
              type="search"
              placeholder="Search assets"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              aria-label="Search assets"
            />
          </div>
        </div>

        <table className="tp-assets__table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Market price</th>
              <th>% Change</th>
              <th>Chart</th>
              <th>Volume (24h)</th>
              <th>Market cap</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((a) => (
              <tr
                key={a.ticker}
                className={`tp-asset-row ${Number(a.change) >= 0 ? "tp-up" : "tp-down"}`}
              >
                <td className="tp-td--asset">
                  <span className="tp-mover__ticker">{a.ticker}</span>
                  <span className="tp-mover__name">{a.name}</span>
                </td>
                <td className="tp-td--price">{a.price}</td>
                <td className="tp-td--change">{a.change}%</td>
                <td className="tp-td--chart">
                  <div className="tp-sparkline" />
                </td>
                <td className="tp-td--vol">{a.vol}</td>
                <td className="tp-td--cap">{a.cap}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="tp-assets__pagination">
          {[1, 2, 3, 4, 5, 6, 7].map((p) => (
            <button
              key={p}
              type="button"
              className={`tp-page-btn ${p === currentPage ? "is-active" : ""}`}
              onClick={() => setPage(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
