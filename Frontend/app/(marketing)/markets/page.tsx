import Navbar from "@/components/Navbar";
import HeroArt from "@/components/HeroArt";
import LiveMarketGrid from "@/components/LiveMarketGrid";
import MarketMarquee from "@/components/MarketMarquee";

export const metadata = {
  title: "Markets — TradeHub",
  description:
    "Track and trade crypto, stocks, and forex with real-time market data, clear pricing, and a single unified platform.",
};

const arrow = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
);

export default function MarketsPage() {
  return (
    <>
      <main className="stage inner">
        <Navbar />

        <p className="eyebrow"><b>GLOBAL MARKETS</b> <i>/</i> <i>LIVE PRICES</i></p>
        <h1><span id="l1">Trade Every Market.</span><span id="l2">In One Place.</span></h1>
        <p className="lead">
          Real-time access to crypto, stocks, and forex.<br />
          Track live prices, spot opportunities, and trade with<br />
          clarity from one professional platform.
        </p>

        <HeroArt
          label="Live market access"
          big="Live"
          sub="Real-time pricing and performance across crypto, stocks, and forex."
        />
      </main>
      <MarketMarquee />

      <section className="section">
        <div className="head">
          <p className="eyebrow"><b>MARKET SNAPSHOT</b> <i>/</i> <i>LIVE OVERVIEW</i></p>
          <h2>Real-time prices across every asset class</h2>
        </div>
        <LiveMarketGrid />
      </section>

      <section className="section">
        <div className="head">
          <p className="eyebrow"><b>ASSET CLASSES</b> <i>/</i> <i>WHAT YOU CAN TRADE</i></p>
          <h2>Built for every kind of trader</h2>
        </div>
        <div className="row">
          <div className="feat">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M8 12h8M12 8v8" /></svg>
            <h3>Crypto</h3>
            <p>Trade leading digital assets with live pricing and a seamless market experience.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 7-8" /><path d="M14 7h6v6" /></svg>
            <h3>Stocks</h3>
            <p>Follow top companies and track performance with clear, actionable market insight.</p>
          </div>
          <div className="div" />
          <div className="feat">
            <svg viewBox="0 0 24 24"><path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8" /></svg>
            <h3>Forex</h3>
            <p>Access major currency pairs and stay ready for global market moves.</p>
          </div>
        </div>
      </section>

      <section className="band">
        <p className="eyebrow"><b>READY TO TRADE</b> <i>/</i> <i>YOUR EDGE</i></p>
        <h2>The market moves. Move with it.</h2>
        <a className="btn" href="/sign-up?redirectTo=/dashboard">Open Account {arrow}</a>
      </section>
    </>
  );
}
